# CrowdCampaign final project: experiments

CrowdCampaign's idea is that anyone can give an idea, an AI shortlists them, and a person picks
the winner. The final project tests that idea on real data and improves it in measured steps.

The data is the Upworthy Research Archive: thousands of real tests in which several headlines were
written for the same story and shown to real readers, with the number who clicked each one. Each
test is like one CrowdCampaign campaign whose real winner we already know. See `data/README.md`
for the download.

## Iterations

| # | Date | Question | Command | Results |
| --- | --- | --- | --- | --- |
| 1 | Oct 20 | A market-intel agent that tracks current trends per campaign | `python -m tracker run` | `reports/` |
| 2 | Oct 27 | Do more ideas give a better winner? | `python -m experiments.crowd_effect` | `results/crowd_effect.html` |
| 3 | Nov 15 | Does that still hold without the tests the archive's authors flagged? | `python -m experiments.recheck_flagged` | `results/recheck_flagged.html` |
| 4 | Nov 15 | With vs without CrowdCampaign: best of N ideas vs the writer's own first idea | `python -m experiments.with_without` | `results/with_without.json` |
| 5 | Dec 1 | Does the AI judge pick the real winner? | `python -m experiments.ai_judge` | `results/ai_judge.json` |
| 6 | Dec 1 | Do the virtual audience and the trust score agree with real readers? | `python -m experiments.virtual_audience` | `results/virtual_audience.json` |
| 7 | Dec 1 | 3-crowd test: people vs AI vs mixed | `python -m experiments.three_crowds` | `results/three_crowds.json` |
| 8 | Dec 8 | Does filling the gaps give more variety than random AI ideas? | `python -m experiments.gap_fill` | `results/gap_fill.json` |
| 9 | Dec 8 | Do AI people with a good track record vote better? | `python -m experiments.graded_audience` | `results/graded_audience.json` |
| 10 | Dec 8 | Does the honest gain estimate match readers it hasn't seen? | `python -m experiments.honest_gain` | `results/honest_gain.json` |

**Run all of 5 to 10 in one go** (one short process, about 130 free AI calls, about 25 minutes):

```bash
python -m experiments.run_all            # or press "Run all experiments" on the app's Results page
python -m experiments.run_all --dry-run  # no AI, about 1 minute: checks everything works
```

If one step stops (no key, a busy AI), the rest still run where they can, and running it again
picks up where it left off (every AI reply is saved).

Every command is run from the project folder (the one with `config.yaml`) and uses only Python's
standard library, so nothing new needs installing. Every run uses a fixed random seed, so it gives
the same numbers each time.

Iterations 5 to 8 also ask an AI (Gemini's free tier, the same free key the tracker uses in
`tracker/.env`). Run them in order (6 reads 5's answers, 9 reads 6's votes), or use `run_all`.
Together they make about 130 AI calls and take about 25 minutes (a 4-second pause between calls
keeps them under the free tier's per-minute limit). Iterations 9 and 10 need no AI. Every reply is saved in `experiments/cache/`, so running a command again costs
nothing, and a run that stopped half-way continues where it left off. Add `--dry-run` to any of
them to check everything works without the AI (its results go to a separate `*.dryrun.json` file
and say DRY RUN). The app's **Results** page shows every result here as soon as it is saved.

To look at the raw data yourself: `python -m experiments.peek` prints a random story with its
competing headlines and how often each was clicked (`--story 2431` shows the same one every time).

## How iteration 2 measures "better"

Each idea's readers are split at random into two halves. The winner among N ideas is picked using one
half and scored on the other half, so the score comes from readers who played no part in choosing it.
Picking and scoring on the same readers would count the winner's lucky streak as quality (the
"winner's curse") and overstate the gain. As a check, the same method is run on copies of the data in
which every idea is equally good; it gives about 0%, so the measured gain is not luck.

## How iterations 5 to 7 measure "better"

- **5, the AI judge.** Only pairs where real readers clearly preferred one headline (a z-test,
  about p < 0.01) are used, so the "real winner" is trustworthy. Each pair is asked twice with the
  two headlines swapped, so a judge that always says "A" scores exactly 50%. Part B lets the judge
  pick 1 of 4 headlines and compares that pick's real clicks with the writer's first headline. The
  judge never sees clicks, so there is no winner's curse in part B.
- **6, the virtual audience and trust.** The same pairs (the first 40). 12 AI readers each pick
  one headline (order shuffled per reader); the majority is the audience's pick. Trust is High when
  the judge gave the same answer both ways AND at least 9 of 12 readers agreed AND they backed the
  same headline; Low when neither was sure or they disagreed. Trust is useful only if High is
  right more often than Low.
- **7, three crowds.** 30 stories. People = the first 4 headlines Upworthy's writers wrote; AI = 4
  headlines from 4 AI people; Mixed = 2 + 2. Variety = how few words the headlines share. Best
  idea = a blind AI judge's score for the crowd's best headline. AI headlines were never shown to
  real readers, so this is an estimate, and AI judges tend to like AI text; the script also
  reports how often the judge's favourite came from the AI crowd.

## How iterations 8 to 10 measure "better"

- **8, fill the gaps.** 30 stories. Every headline is tagged with one of 8 angles (question,
  number, reaction, quote, explainer, story, surprise, call to action). The "people" are the
  first 2 headlines the writers wrote. Random AI: 2 AI writers add 2 headlines with no guidance.
  Gap-filling AI: the same writers are told which angles the people missed and asked for those.
  Measured: angles covered (of 4 headlines), variety, a blind AI judge's score for the best
  headline, and how often the gap-filling writer used the angle it was asked for.
- **9, graded audience.** Reuses iteration 6's votes (no AI). On a random half of the pairs it
  learns each AI reader's hit rate, turns it into a vote weight (log-odds; readers no better than
  chance get 0), then compares weighted and equal majorities on the other half. 500 random splits;
  the result is the average difference with a 95% range.
- **10, honest gain.** Real click data only (no AI). A test on 10% of readers picks the best of the
  first 4 headlines; how much better it looked on that 10% is the naive estimate, and how it really
  did on the other 90% is the truth. A shrink factor (truth ÷ naive) is learned on half the
  stories and checked on the other half. The app's honest gain estimate uses this factor.

## Progress log

`LOG.md` has one short entry per iteration: what was run, what it showed, and what was decided next.
