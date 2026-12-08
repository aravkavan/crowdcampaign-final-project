"""Run every AI experiment in one go: iterations 5 to 10, in order.

    python -m experiments.run_all             (about 130 AI calls, about 25 minutes)
    python -m experiments.run_all --dry-run   (no AI, about 1 minute: checks everything works)

Each one saves its own results file; the app's Results page shows them as they land. If one
stops (no key, a busy AI), the rest still run where they can, and running this again picks up
where it left off: every AI answer is saved, so nothing is paid for twice.
"""
from __future__ import annotations

import argparse
import time

from . import ai_judge, gap_fill, graded_audience, honest_gain, three_crowds, virtual_audience

STEPS = [
    (5, "Does the AI judge pick the real winner?", ai_judge.main, True),
    (6, "Do the virtual audience and trust score agree with real readers?", virtual_audience.main, True),
    (7, "3-crowd test: people vs AI vs mixed", three_crowds.main, True),
    (8, "Does filling the gaps give more variety?", gap_fill.main, True),
    (9, "Do AI people with a good track record vote better?", graded_audience.main, False),
    (10, "Does the honest gain estimate match unseen readers?", honest_gain.main, False),
]


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="python -m experiments.run_all", description=__doc__.splitlines()[0])
    parser.add_argument("--dry-run", action="store_true", help="no AI: check everything works")
    args = parser.parse_args(argv)
    summary = []
    for number, question, run, uses_ai in STEPS:
        print(f"\n=== Iteration {number}: {question}", flush=True)
        started = time.time()
        flags = ["--dry-run"] if args.dry_run and (uses_ai or number == 9) else []
        try:
            code = run(flags)
        except SystemExit as exit_:  # argparse or a script that exits
            code = exit_.code if isinstance(exit_.code, int) else 1
        except Exception as err:  # keep going: one failure must not stop the rest
            print(f"  Failed: {err}", flush=True)
            code = 1
        took = round(time.time() - started)
        summary.append((number, "done" if code == 0 else "needs a re-run", took))
    print("\n=== Summary", flush=True)
    for number, status, took in summary:
        print(f"  Iteration {number}: {status} ({took}s)", flush=True)
    print("Open the app's Results page to see the numbers.", flush=True)
    return 0 if all(s == "done" for _, s, _ in summary) else 1


if __name__ == "__main__":
    raise SystemExit(main())
