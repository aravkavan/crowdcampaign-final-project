"""A small, careful door to the AI for iterations 5 to 7 (standard library only).

- Key: GEMINI_API_KEY from the environment, else tracker/.env, else backend/.env.local.
  The key is never printed or saved.
- Model: EXPERIMENT_MODEL, else GEMINI_MODEL, else gemini-3.5-flash-lite (OpenAI-compatible endpoint).
- Every reply is cached in experiments/cache/, so running a script again costs nothing and
  a run that stopped half-way picks up where it left off.
- A hard cap on calls per run (--max-calls) and a pause between calls (--sleep) keep you
  inside the free tier. A run that hits the cap saves what it has and says so.
- --dry-run uses no AI at all (simple stand-ins), to check the pipeline end to end. Its results
  go to a separate *.dryrun.json file and are labelled DRY RUN everywhere.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = Path(__file__).resolve().parent / "cache"
DEFAULT_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"


class AiStop(Exception):
    """The run must stop (no key, cap reached, key rejected). The message says what to do."""


def _from_env_file(path: Path, name: str) -> str:
    try:
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith(f"{name}=") and not line.startswith("#"):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    except OSError:
        pass
    return ""


def find_key() -> str:
    return (
        os.environ.get("GEMINI_API_KEY", "").strip()
        or _from_env_file(ROOT / "tracker" / ".env", "GEMINI_API_KEY")
        or _from_env_file(ROOT / "backend" / ".env.local", "GEMINI_API_KEY")
    )


def extract_json(text: str):
    cleaned = re.sub(r"```(?:json)?", "", str(text)).strip()
    starts = [i for i in (cleaned.find("{"), cleaned.find("[")) if i != -1]
    for start in ([0] + sorted(starts)):
        for end in (cleaned.rfind("}"), cleaned.rfind("]")):
            if end > start:
                try:
                    return json.loads(cleaned[start : end + 1])
                except ValueError:
                    continue
    raise ValueError("the AI reply was not valid JSON")


def as_object(data) -> dict:
    """The reply as a dict: a bare list becomes {"answers": list}."""
    if isinstance(data, dict):
        return data
    if isinstance(data, list):
        return {"answers": data, "headlines": data, "scores": data}
    return {}


class Ai:
    def __init__(self, name: str, max_calls: int, sleep: float, dry_run: bool = False):
        self.name = name
        self.max_calls = max_calls
        self.sleep = sleep
        self.dry_run = dry_run
        self.calls = 0  # real calls made in this run
        self.cached = 0
        self.unusable = 0  # batches the AI never answered with usable JSON
        self.model = os.environ.get("EXPERIMENT_MODEL") or os.environ.get("GEMINI_MODEL") or "gemini-3.5-flash-lite"
        self.url = os.environ.get("GEMINI_API_URL") or DEFAULT_URL
        self.key = "" if dry_run else find_key()
        if not dry_run and not self.key:
            raise AiStop(
                "No GEMINI_API_KEY found. Put it in tracker/.env (the same key the tracker uses), "
                "or run with --dry-run to test the pipeline without AI."
            )
        CACHE_DIR.mkdir(exist_ok=True)
        self.cache_file = CACHE_DIR / f"{name}.jsonl"
        self.cache = {}
        if self.cache_file.exists():
            for line in self.cache_file.read_text(encoding="utf-8").splitlines():
                try:
                    row = json.loads(line)
                    self.cache[row["k"]] = row["v"]
                except (ValueError, KeyError):
                    continue

    def label(self) -> str:
        return "dry run (no AI)" if self.dry_run else f"gemini:{self.model}"

    def ask_json(self, system: str, prompt: str, temperature: float = 0.0) -> dict:
        """Ask and return the parsed JSON object, or {} if the AI never gave usable JSON (that batch
        is then skipped and counted as unanswered). Only usable replies are cached, keyed by
        (model, system, prompt, temperature)."""
        key = hashlib.sha256(json.dumps([self.model, system, prompt, temperature]).encode()).hexdigest()
        if key in self.cache:
            self.cached += 1
            return as_object(extract_json(self.cache[key]))
        for _ in range(2):  # one more try if the reply isn't JSON
            if self.calls >= self.max_calls:
                raise AiStop(f"Reached --max-calls {self.max_calls}. Run the same command again to continue (done work is cached).")
            text = self._post(system, prompt, temperature)
            self.calls += 1
            if self.sleep:
                time.sleep(self.sleep)
            try:
                data = extract_json(text)
            except ValueError:
                print("  (the AI reply wasn't JSON; trying once more)", flush=True)
                continue
            self.cache[key] = text
            with self.cache_file.open("a", encoding="utf-8") as fh:
                fh.write(json.dumps({"k": key, "v": text}) + "\n")
            return as_object(data)
        self.unusable += 1
        return {}

    def _post(self, system: str, prompt: str, temperature: float) -> str:
        body = json.dumps({
            "model": self.model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
            "temperature": temperature,
        }).encode()
        for attempt in range(4):
            request = urllib.request.Request(
                self.url, data=body, method="POST",
                headers={"content-type": "application/json", "authorization": f"Bearer {self.key}"},
            )
            try:
                with urllib.request.urlopen(request, timeout=60) as res:
                    data = json.loads(res.read().decode("utf-8"))
                content = data["choices"][0]["message"]["content"]
                if isinstance(content, list):
                    content = "".join(part.get("text", "") for part in content)
                if not str(content).strip():
                    raise ValueError("empty reply")
                return str(content)
            except urllib.error.HTTPError as err:
                if err.code in (401, 403):
                    raise AiStop("The Gemini key was rejected (HTTP %d). Check GEMINI_API_KEY." % err.code) from None
                if err.code == 404:
                    raise AiStop(f"Model {self.model} not found. Set EXPERIMENT_MODEL to a model your key can use.") from None
                if err.code not in (429, 500, 502, 503, 504) or attempt == 3:
                    raise AiStop(f"The AI answered HTTP {err.code}. Try again later (done work is cached).") from None
                wait = float(err.headers.get("retry-after") or 0) or 10 * (attempt + 1)
                print(f"  (busy: HTTP {err.code}, waiting {wait:.0f}s)", flush=True)
                time.sleep(min(wait, 60))
            except (urllib.error.URLError, TimeoutError, ValueError, KeyError) as err:
                if attempt == 3:
                    raise AiStop(f"Couldn't get an answer from the AI ({err}). Try again later (done work is cached).") from None
                time.sleep(5 * (attempt + 1))
        raise AiStop("The AI didn't answer.")


def add_ai_args(parser, max_calls: int, sleep: float = 4.0):
    parser.add_argument("--max-calls", type=int, default=max_calls, help=f"most AI calls this run (default {max_calls})")
    parser.add_argument("--sleep", type=float, default=sleep, help=f"seconds between AI calls (default {sleep}: about 15 a minute)")
    parser.add_argument("--dry-run", action="store_true", help="no AI: test the pipeline with simple stand-ins")


def result_path(results_dir: Path, name: str, dry_run: bool) -> Path:
    return results_dir / (f"{name}.dryrun.json" if dry_run else f"{name}.json")
