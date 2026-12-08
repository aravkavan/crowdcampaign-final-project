"""Iteration 10: does the honest gain estimate match readers it hasn't seen?

A brand tests its top 4 ideas on a small share of its readers and sees "the winner beat our
first idea by +X%". That number flatters the winner: it won partly by luck on those readers
(the winner's curse). Here we measure how much, on real Upworthy tests, and check a correction:

  1. Pick: on a small share of readers (10% by default), take the best of the first 4 headlines.
  2. Naive estimate: its gain over the first headline on those SAME readers.
  3. Actual: its gain over the first headline on the OTHER readers (what you'd really get).
  4. Correction: learn "actual / naive" on half of the stories, apply it to the other half, and
     see whether the corrected estimate lands closer to the actual gain than the naive one.

    python -m experiments.honest_gain

No AI calls, a few seconds. Fixed seed. Saves results/honest_gain.json (the app's honest gain
estimate reads the shrink factor from it).
"""
from __future__ import annotations

import argparse
import json
import random
from datetime import datetime

from .ai import result_path
from .upworthy import RESULTS_DIR, DataError, fail, find_csv
from .with_without import load_in_written_order, split


def gain(pick: float, first: float) -> float:
    return (pick / first - 1) * 100 if first > 0 else 0.0


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="python -m experiments.honest_gain", description=__doc__.splitlines()[0])
    parser.add_argument("csv", nargs="?", help="the Upworthy packages CSV (default: the one in experiments/data)")
    parser.add_argument("--share", type=float, default=0.10, help="share of readers the test uses (default 0.10)")
    parser.add_argument("--min-impressions", type=int, default=1000)
    parser.add_argument("--seed", type=int, default=7)
    args = parser.parse_args(argv)
    try:
        path = find_csv(args.csv)
        print(f"Reading {path.name} ...", flush=True)
        stories = [s for s in load_in_written_order(path, args.min_impressions) if len(s) >= 4]
    except DataError as err:
        return fail(str(err))

    rnd = random.Random(args.seed)
    rows = []
    for ideas in stories:
        four = ideas[:4]
        rates = [split(r["n"], r["c"], args.share, rnd) for r in four]  # (rate on the test readers, rate on the rest)
        best = max(range(4), key=lambda j: rates[j][0])
        rows.append({"pick_first": rates[0][0], "pick_best": rates[best][0], "rest_first": rates[0][1], "rest_best": rates[best][1]})

    # Gains are ratios of totals (clicks per reader summed over stories), like iteration 4.
    def total_gain(group, best_key, first_key):
        return gain(sum(r[best_key] for r in group), sum(r[first_key] for r in group))

    rnd.shuffle(rows)
    half = len(rows) // 2
    train, test = rows[:half], rows[half:]
    shrink = total_gain(train, "rest_best", "rest_first") / total_gain(train, "pick_best", "pick_first")
    naive = total_gain(test, "pick_best", "pick_first")
    actual = total_gain(test, "rest_best", "rest_first")
    corrected = naive * shrink

    # Per-story error of the two estimates (in percentage points), on the test half.
    def story_gain(r, best_key, first_key):
        return gain(r[best_key], r[first_key]) if r[first_key] > 0 else None

    errs_naive, errs_corrected = [], []
    for r in test:
        n, a = story_gain(r, "pick_best", "pick_first"), story_gain(r, "rest_best", "rest_first")
        if n is None or a is None:
            continue
        errs_naive.append(abs(n - a))
        errs_corrected.append(abs(n * shrink - a))
    median = lambda xs: sorted(xs)[len(xs) // 2] if xs else None  # noqa: E731

    out = {
        "iteration": 10,
        "question": "Does the honest gain estimate match readers it hasn't seen?",
        "run_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "dry_run": False,
        "settings": {"pick_share": args.share, "ideas": 4, "seed": args.seed, "min_impressions": args.min_impressions},
        "stories": len(rows),
        "shrink_factor": round(shrink, 3),
        "naive_gain": round(naive, 1),
        "actual_gain": round(actual, 1),
        "corrected_gain": round(corrected, 1),
        "naive_error": round(abs(naive - actual), 1),
        "corrected_error": round(abs(corrected - actual), 1),
        "median_story_error": {"naive": round(median(errs_naive), 1), "corrected": round(median(errs_corrected), 1)},
    }
    RESULTS_DIR.mkdir(exist_ok=True)
    target = result_path(RESULTS_DIR, "honest_gain", False)
    target.write_text(json.dumps(out, indent=1))
    print(f"On {len(rows)} stories, a test on {round(args.share * 100)}% of readers showed {naive:+.1f}%; "
          f"the other readers really gave {actual:+.1f}%.")
    print(f"Shrink factor {shrink:.2f} (learned on the other half): corrected estimate {corrected:+.1f}%. "
          f"Error: naive {out['naive_error']} points, corrected {out['corrected_error']} points. Saved {target}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
