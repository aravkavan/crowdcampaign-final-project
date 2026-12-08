# Final project log

One entry per iteration, in my own words: what I ran, what I saw, what I decided.
Three lines each. This log becomes the backbone of the final report.

## Iteration 1 (week of Oct 20): a market-intel agent

- **Ran:** `python -m tracker run`, twice, at least a day apart.
- **Saw:** [what the tracker found for the campaigns, and what was new on the second run]
- **Decided:** [for example: keep it to 3 campaigns, run by hand, so the cost stays fixed]

## Iteration 2 (week of Oct 27): do more ideas give a better winner?

- **Ran:** `python -m experiments.peek` and `python -m experiments.crowd_effect`
- **Saw:** [the main number, and one thing that surprised you]
- **Decided:** [what it means for CrowdCampaign, for example: a campaign should collect at least 4 ideas before judging]

## Iteration 3 (Nov 15): does the result hold without the flagged tests?

- **Ran:** `python -m experiments.recheck_flagged`
- **Saw:** [for example: best of 4 went from +20.9% to +21.7% with the flagged tests removed (1,503 stories), so it holds]
- **Decided:** [for example: always leave the flagged dates out from now on]

## Iteration 4 (Nov 15): with vs without CrowdCampaign

- **Ran:** `python -m experiments.with_without`
- **Saw:** [for example: best of 4 beats the writer's first idea by +16% (12.0 → 13.8 clicks per 1,000 readers); a tiny 5% test gives only +6%]
- **Decided:** [for example: next, measure how close the AI judge gets to a real reader test]

## Iteration 5 (Dec 1): does the AI judge pick the real winner?

- **Ran:** `python -m experiments.ai_judge`
- **Saw:** [the accuracy vs 50% chance, the "same answer when swapped" number, and the best-of-4 pick vs the first headline]
- **Decided:** [for example: the judge only shortlists; a person (and later a real test) must pick]

## Iteration 6 (Dec 1): do the virtual audience and the trust score agree with real readers?

- **Ran:** `python -m experiments.virtual_audience`
- **Saw:** [the audience's accuracy, one AI reader alone, and High vs Low trust accuracy]
- **Decided:** [for example: show trust in the app only if High really is right more often than Low]

## Iteration 7 (Dec 1): the 3-crowd test

- **Ran:** `python -m experiments.three_crowds`
- **Saw:** [variety and best-idea score for people, AI and mixed; how often the judge's favourite came from AI]
- **Decided:** [for example: keep mixing people and AI people; never let AI ideas replace people's]

## Iteration 8 (Dec 8): does filling the gaps give more variety?

- **Ran:** `python -m experiments.gap_fill` (or `run_all`)
- **Saw:** [angles covered by gap-filling AI vs random AI (of 4 headlines), variety, best-idea score, and how often it used the angle it was asked for]
- **Decided:** [for example: keep "Fill the gaps" as the default way to add AI ideas if it covers more angles without a worse best idea]

## Iteration 9 (Dec 8): do AI people with a good track record vote better?

- **Ran:** `python -m experiments.graded_audience` (no AI; reuses iteration 6's votes)
- **Saw:** [graded vs equal votes, the difference and its 95% range, the best single AI reader]
- **Decided:** [for example: if the range includes 0, keep equal votes: simpler and just as good]

## Iteration 10 (Dec 8): does the honest gain estimate match unseen readers?

- **Ran:** `python -m experiments.honest_gain` (no AI)
- **Saw:** [what a 10% test showed vs what the other readers really gave, the shrink factor, and the error before and after correcting]
- **Decided:** [for example: the app's honest gain estimate always shows the corrected number, with its source]
