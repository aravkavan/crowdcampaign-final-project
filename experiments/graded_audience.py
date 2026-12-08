"""Iteration 9: do AI people with a good track record vote better?

Iteration 6 asked 12 AI readers which headline they'd click, on real Upworthy pairs whose real
winner we know. Some readers may simply be better judges than others. Here each reader EARNS
their vote: we score every reader on half of the pairs (training), give good judges more weight,
and test the weighted vote on the other half (pairs it never saw). Repeated over many random
splits so the answer doesn't depend on one lucky split.

    python -m experiments.graded_audience

No AI calls: it reuses iteration 6's saved answers (run that first). Saves results/graded_audience.json.
"""
from __future__ import annotations

import argparse
import json
import math
import random
from datetime import datetime

from .ai import result_path
from .upworthy import RESULTS_DIR, fail


def weight(right: int, total: int) -> float:
    """How much a reader's vote counts: the log-odds of being right (smoothed), never below 0."""
    p = (right + 1) / (total + 2)
    return max(0.0, math.log(p / (1 - p)))


def accuracy(pairs: list, votes: dict, weights: dict) -> float:
    score = 0.0
    for pid in pairs:
        yes = sum(weights[r] for r, right in votes[pid].items() if right)
        no = sum(weights[r] for r, right in votes[pid].items() if not right)
        score += 1.0 if yes > no else 0.5 if yes == no else 0.0
    return score / len(pairs)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="python -m experiments.graded_audience", description=__doc__.splitlines()[0])
    parser.add_argument("--splits", type=int, default=500, help="random train/test splits (default 500)")
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--dry-run", action="store_true", help="use iteration 6's dry-run file")
    args = parser.parse_args(argv)
    try:
        source = json.loads(result_path(RESULTS_DIR, "virtual_audience", args.dry_run).read_text())
    except (OSError, ValueError):
        return fail("Run iteration 6 first: python -m experiments.virtual_audience")
    votes = source.get("votes")
    if not votes:
        return fail("Iteration 6's results have no per-reader answers. Run it again (it reuses its saved AI answers).")
    readers = source.get("readers") or sorted({r for v in votes.values() for r in v})
    pairs = sorted(pid for pid, v in votes.items() if len(v) >= 6)
    if len(pairs) < 10:
        return fail("Too few answered pairs to split. Run iteration 6 to the end first.")

    rnd = random.Random(args.seed)
    graded, equal, diffs = [], [], []
    for _ in range(args.splits):
        shuffled = pairs[:]
        rnd.shuffle(shuffled)
        half = len(shuffled) // 2
        train, test = shuffled[:half], shuffled[half:]
        w = {}
        for r in readers:
            answers = [votes[pid][r] for pid in train if r in votes[pid]]
            w[r] = weight(sum(answers), len(answers))
        if not any(w.values()):  # nobody beat a coin on the training half: fall back to equal votes
            w = {r: 1.0 for r in readers}
        g = accuracy(test, votes, w)
        e = accuracy(test, votes, {r: 1.0 for r in readers})
        graded.append(g)
        equal.append(e)
        diffs.append(g - e)

    diffs.sort()
    mean = lambda xs: sum(xs) / len(xs)  # noqa: E731
    per_reader = []
    for r in readers:
        answers = [votes[pid][r] for pid in pairs if r in votes[pid]]
        per_reader.append({"name": r, "pairs": len(answers), "right_pct": round(100 * sum(answers) / len(answers), 1) if answers else None})
    out = {
        "iteration": 9,
        "question": "Do AI people with a good track record vote better?",
        "run_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "dry_run": bool(source.get("dry_run")),
        "settings": {"splits": args.splits, "seed": args.seed, "weight": "log-odds of training accuracy, min 0"},
        "pairs": len(pairs),
        "splits": args.splits,
        "graded_accuracy": round(100 * mean(graded), 1),
        "equal_accuracy": round(100 * mean(equal), 1),
        "difference": round(100 * mean(diffs), 1),
        "difference_range": [round(100 * diffs[int(0.025 * len(diffs))], 1), round(100 * diffs[int(0.975 * len(diffs)) - 1], 1)],
        "readers": sorted(per_reader, key=lambda x: -(x["right_pct"] or 0)),
    }
    RESULTS_DIR.mkdir(exist_ok=True)
    target = result_path(RESULTS_DIR, "graded_audience", out["dry_run"])
    target.write_text(json.dumps(out, indent=1))
    tag = "DRY RUN (no AI): " if out["dry_run"] else ""
    print(f"{tag}Graded votes picked the real winner {out['graded_accuracy']}% of the time; equal votes {out['equal_accuracy']}% "
          f"({out['difference']:+} points, 95% range {out['difference_range'][0]:+} to {out['difference_range'][1]:+}), "
          f"on {len(pairs)} pairs over {args.splits} splits.")
    best = out["readers"][0]
    print(f"Best single AI reader: {best['name']} ({best['right_pct']}%). Saved {target}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
