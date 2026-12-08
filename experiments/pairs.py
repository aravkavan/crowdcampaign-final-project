"""Shared pieces for iterations 5 to 7: stories with their text, clear winner pairs, and simple stats.

A "clear pair" is the best and the worst headline of one story when real readers preferred the best
one by a margin too large to be luck (a two-proportion z-test, |z| >= 2.58, about p < 0.01). So the
"real winner" of each pair is trustworthy, and we can ask: does the AI pick it too?
"""
from __future__ import annotations

import csv
import html
import math
import random
import re

from .upworthy import SAME_TOO, DataError, _normal_headline, in_flagged_window


def load_rich(path, min_impressions: int = 1000) -> list[dict]:
    """Stories (flagged dates left out) with their lede text and ideas in the order they were written."""
    csv.field_size_limit(10**8)
    groups: dict = {}
    with open(path, newline="", encoding="utf-8", errors="replace") as fh:
        reader = csv.DictReader(fh)
        if "created_at" not in (reader.fieldnames or []):
            raise DataError("This file has no created_at column.")
        for i, row in enumerate(reader):
            if in_flagged_window(row.get("created_at")):
                continue
            try:
                n = int(float(row["impressions"] or 0))
                c = int(float(row["clicks"] or 0))
            except ValueError:
                continue
            h = _normal_headline(row.get("headline"))
            test = (row.get("clickability_test_id") or "").strip()
            if not h or not test or n < min_impressions or c < 0 or c > n:
                continue
            rest = tuple(_normal_headline(row.get(col)) for col in SAME_TOO)
            key = (test, (row.get("eyecatcher_id") or "").strip(), rest)
            g = groups.setdefault(key, {"id": test, "excerpt": rest[0], "lede": rest[1], "ideas": {}})
            rec = g["ideas"].get(h.lower())
            when = (row.get("created_at") or "", i)
            if rec:
                rec["n"] += n
                rec["c"] += c
                rec["when"] = min(rec["when"], when)
            else:
                g["ideas"][h.lower()] = {"h": h, "n": n, "c": c, "when": when}
    stories = []
    for (test, image, _rest), g in groups.items():
        ideas = sorted(g["ideas"].values(), key=lambda r: r["when"])
        if len(ideas) >= 2:
            stories.append({"id": f"{test}:{image[:6]}", "lede": plain_text(g["lede"]), "excerpt": plain_text(g["excerpt"]), "ideas": ideas})
    stories.sort(key=lambda s: s["id"])
    return stories


def plain_text(value: str) -> str:
    """Lede text without HTML tags, for prompts."""
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", value or "")).split())[:600]


def z_score(a: dict, b: dict) -> float:
    p1, p2 = a["c"] / a["n"], b["c"] / b["n"]
    pooled = (a["c"] + b["c"]) / (a["n"] + b["n"])
    se = math.sqrt(pooled * (1 - pooled) * (1 / a["n"] + 1 / b["n"])) or 1e-9
    return (p1 - p2) / se


def clear_pairs(stories: list[dict], count: int, seed: int) -> list[dict]:
    """Up to `count` stories' (winner, loser) pairs where real readers clearly preferred the winner."""
    pairs = []
    for s in stories:
        ranked = sorted(s["ideas"], key=lambda r: r["c"] / r["n"], reverse=True)
        best, worst = ranked[0], ranked[-1]
        if z_score(best, worst) >= 2.58:
            pairs.append({"id": s["id"], "lede": s["lede"], "winner": best, "loser": worst})
    random.Random(seed).shuffle(pairs)
    return pairs[:count]


def wilson(k: float, n: int) -> list[float]:
    """95% range for a share k/n, in percent."""
    if not n:
        return [0.0, 0.0]
    z = 1.96
    p = k / n
    centre = (p + z * z / (2 * n)) / (1 + z * z / n)
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return [round(100 * (centre - half), 1), round(100 * (centre + half), 1)]


def pct(k: float, n: int) -> float:
    return round(100 * k / n, 1) if n else 0.0


def words(text: str) -> set:
    stop = {"the", "a", "an", "and", "or", "of", "to", "in", "on", "is", "it", "this", "that", "for", "with",
            "you", "your", "i", "he", "she", "they", "we", "what", "how", "was", "are", "be", "at", "by", "his", "her"}
    return {w for w in re.findall(r"[a-z0-9']+", text.lower()) if w not in stop and len(w) > 1}


def variety(headlines: list[str]) -> float:
    """How different the headlines are from each other: 0 = identical words, 1 = no words shared."""
    sets = [words(h) for h in headlines]
    dists = []
    for i in range(len(sets)):
        for j in range(i + 1, len(sets)):
            union = sets[i] | sets[j]
            dists.append(1 - (len(sets[i] & sets[j]) / len(union) if union else 1))
    return round(sum(dists) / len(dists), 3) if dists else 0.0


# 12 made-up readers for the virtual audience, in the same style as the app's AI people,
# but living in the US (Upworthy's readers were mostly American).
AUDIENCE = [
    {"name": "Maya", "age": 26, "city": "New York", "job": "UX designer", "voice": "visual, cares how things look on Instagram"},
    {"name": "Jake", "age": 50, "city": "Columbus, Ohio", "job": "hardware shop owner", "voice": "plain-spoken, practical, no time for fluff"},
    {"name": "Grace", "age": 66, "city": "Tampa", "job": "retired nurse", "voice": "kind, community-minded, shares on Facebook"},
    {"name": "Dev", "age": 22, "city": "Austin", "job": "engineering student", "voice": "meme-literate, sceptical of clickbait"},
    {"name": "Rosa", "age": 38, "city": "Los Angeles", "job": "single mum and bus driver", "voice": "busy, warm, reads on her commute"},
    {"name": "Tom", "age": 45, "city": "Denver", "job": "high-school teacher", "voice": "curious, likes stories with a lesson"},
    {"name": "Aisha", "age": 31, "city": "Atlanta", "job": "nurse practitioner", "voice": "values fairness, reads about health and justice"},
    {"name": "Brian", "age": 58, "city": "rural Iowa", "job": "farmer", "voice": "traditional, distrusts big-city media"},
    {"name": "Lily", "age": 19, "city": "Seattle", "job": "college freshman", "voice": "into causes, shares what moves her"},
    {"name": "Marcus", "age": 34, "city": "Chicago", "job": "accountant", "voice": "analytical, wants facts not drama"},
    {"name": "Hannah", "age": 29, "city": "Boston", "job": "PhD student", "voice": "nerdy, likes surprising science"},
    {"name": "Carlos", "age": 41, "city": "San Antonio", "job": "restaurant owner", "voice": "family-first, loves feel-good stories"},
]
