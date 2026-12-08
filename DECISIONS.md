# Decisions notepad

Short questions and answers for every big choice. Newest week at the bottom.

## Week of Nov 16 (demo build)

**Build inside the existing app, or a separate demo?**
Inside the app. It grows into the final product.

**Keep the market-intel tracker?**
Yes, inside this project: the Market intel page and a box on each campaign. "Find moments" (Nov 24) builds on its search.

**Split new code into small files?**
Yes. Every new feature lives in its own folder (`backend/src/features/...`, `frontend/src/features/...`). A fix changes one small file.

**Where do the brand card and the context card live?**
On the campaign (two new columns). One campaign = one brand + one moment.

**Brand card: does the AI search the web for the brand?**
Not yet. On Monday the AI drafts it from the brand name, the brief, and any "About us" text the organizer pastes in. Web search comes with "Find moments" (Nov 24).

**How are AI agents stored?**
Each agent is a special user account that can never log in (no usable password). That way each agent gives one idea per campaign, the same rule as people.

**One AI call per agent, or one call for all agents?**
One call per agent. Separate calls give more different ideas, which is the whole point of a crowd.

**How many agents per click?**
Up to 10 per click, picked to match the place and audience on the context card. 16 agents exist in total.

**Is the safety check AI or rules?**
Rules (fast, free, predictable) on Monday. It blocks real famous names, team and event trademarks, "official sponsor" claims, attempts to trick the AI judge, and swearing. It warns about tragedy, politics and religion, and anything on the brand's "never" list. An AI safety pass comes with the final check (Dec 1).

**Are blocked ideas deleted?**
No. They stay visible with the reason, but never enter the Top 10.

**When are images made?**
Only after a person picks the winner. 4 images in 4 styles, then the person picks one or presses Redo. Pictures never influence which idea wins.

**Which image tool?**
Cloudflare Workers AI, model FLUX.1 schnell (free daily allowance). Since Dec 1: FLUX.2 [klein] 4B, see the last question below. Without a Cloudflare key, the app shows labelled placeholder cards so the demo never breaks.

**Where are images stored?**
In the database, so they survive restarts and moving computers.

**Do image links need a login?**
No. Each image has a long random id that cannot be guessed, so a plain `<img>` tag can show it.

**Does the AI ever pick the winner?**
No. Still only the organizer's "Pick as winner" button can set a winner.

**What if no AI key is set?**
Everything still works with clearly labelled offline versions (offline scores, sample agent ideas, placeholder images). Nothing pretends to be AI when it isn't.

**Preload the Messi-style demo campaign now (planned for Dec 8)?**
Yes, as demo data only, so Monday's demo runs in 2 minutes. It is a made-up juice brand and a pretend farewell match; no real names or logos.

**Re-check +20.9% without the flagged Upworthy tests?**
Yes. New script `experiments/recheck_flagged.py`. The old result stays as it was; the new number is reported next to it.

**Does the +20.9% hold without the flagged Upworthy tests?**
Yes. Re-run on Nov 15 without tests created June 25, 2013 to Jan 10, 2014 (4,278 of 22,666 versions left out): best of 4 ideas = **+21.7%** (95% range +20.4% to +23.2%) on 1,503 stories, vs +20.9% before. Same method, same seed.

**One command to run the app?**
Yes. `npm run setup` once, then `npm start` from the project folder. Two terminals still work too.

**Can the demo be reset for practice?**
Yes. `npm run fresh-demo` deletes every campaign (with its ideas, scores and pictures) and loads the 25 demo campaigns again. Accounts, Results numbers and tracker run history stay. (Before Dec 8, `npm run reset-demo` reset only the Taronja campaign.)

**Found while testing: the browser blocked saving the brand card.**
The server only allowed GET, POST, PATCH and DELETE from the browser. PUT was added to the allowed list.

**Nov 16 merge: did the new files overwrite the market-intel tracker?**
Yes, by accident (they were built on the Sep 28 A1 code). Fixed: the tracker tables, `/api/tracker` routes, Market intel page and nav link, its styles, the Loop Bottle demo campaign and the tracker part of the README are all back. `npm run check`: 51/51.

**Was `tracker/.env` safe?**
No. The copied `.gitignore` had lost the lines that keep `tracker/.env` (real keys), `.venv/` and `__pycache__/` out of git. Restored.

**Where does Market intel go on the campaign page?**
Below the 6 steps, so the flow stays first in the demo.

**How much text on screen?**
One short line per step. Long briefs and AI summaries show one line, with a "Show full brief" / "Read the idea" button. No screen asks you to run a command.

**Where is the +16% experiment?**
`python -m experiments.with_without` (iteration 4). Results in `experiments/results/with_without.json`.

**What is the project called?**
CrowdCampaign final project: folder and repo `crowdcampaign-final-project`. The tracker and the app are parts of it, not separate assignments.

**Why did setup print a DEP0190 warning on Windows?**
Node warns when a list of arguments is passed together with a shell. The setup and start scripts now pass one plain command on Windows. Harmless before, gone now.

**First real picture run (Nov 17): Cloudflare said 400 "seed not allowed".**
FLUX.1 schnell only takes `prompt` and `steps`. Removed `seed`. (FLUX.2 klein, the default since Dec 1, takes a form upload with `prompt`, `width` and `height`.) Pictures still differ on Redo because the AI writes new prompts each time.

**Who can edit a campaign? (Nov 17)**
Its organizer, and the grader account (`NYUgrader`) for every campaign. Nobody else. Set by `ADMIN_USERNAMES`.

**Can a winner be changed?**
Yes: "Undo winner", then pick again. Undoing removes that winner's pictures. Only a person can pick or undo; the AI still never can.

**Can AI ideas be taken back?**
Yes, "Remove AI ideas" (before a winner is picked). People's ideas are never removed.

**How is the Top 10 scored for what the brand needs?**
Ideas are scored only on 1 to 3 brand factors (typed by the organizer or suggested by the AI from the brand card; always editable). Overall = their average. Dec 8: the 4 fixed scores (creativity, fit, doable, reach) were removed because nobody could edit them; a campaign now needs at least one factor before ranking. "Re-rank" re-scores everything.

**Pictures: how do you keep the good ones?**
Press "Keep" on any picture. "Redo the rest" only replaces the ones not kept, so kept pictures are never lost. Every picture has "Download".

**Moment: can AI find it?**
Yes, "Find with AI", and "Try another" to reshuffle. Fields a person typed are locked; the AI only fills empty fields and its own earlier ones (marked "AI").

**Can you see who an AI agent is?**
Yes: click the "AI agent" tag for its card (city, job, how it thinks, languages, interests). All 16 are made up.

**Market intel: how much text?**
One line per item; "More" opens the summary and source.

## Week of Dec 1 (finishing the project)

**What happens when the 16 AI agents run out?**
The AI makes new made-up people for the campaign (different ages, cities, jobs) and saves them as agent accounts, so later campaigns reuse them instead of making more. Without an AI key a simple generator makes labelled sample people. Each campaign can have at most 60 AI ideas, so the cost of one campaign stays bounded.

**How are new AI people kept safe?**
Every one is checked before it is saved: adults only (18 to 85), first names only, no name the safety rules block (famous people), no copy of someone who already exists (same name and city). Their card says "Made by the AI when the first 16 ran out".

**Faster AI ideas?**
Agents write 4 at a time (AGENT_PARALLEL, 1 to 8). Higher is faster but free tiers rate-limit; the one-retry-then-skip rule still applies.

**Why does the judge score every idea twice?**
LLM judges favour what they read first and can change their mind. Each run shows the ideas in a new random order and new batches, and the scores are averaged. How far apart the two runs were ("spread") goes into the trust score. JUDGE_RUNS sets it (1 to 3, default 2). The overall score is still the plain average of the scores shown, so anyone can check it.

**Why was the field called "runs" and not "passes"?**
The course check flags any response field whose name contains "pass" (it looks for password leaks). "runs" avoids a false alarm.

**What is the trust score?**
A simple rule, not a black box, in `features/audience/trust.js`. Two checks: is the judge sure (its two scores within 1 point), and does the audience like it (60%+ would click or share). High needs both; one bad check makes it Low; the rest is Medium. Iteration 6 tests whether High really is right more often than Low on real reader data.

**Why a virtual audience if the judge already scores ideas?**
The judge scores like a marketer; the audience reacts like the people the brand wants to reach (12 AI people picked to fit the moment). Each person gets one call with the Top 10 in a new random order, and answers share / click / skip with a one-line reason. It is a cheap first test, never the final word (the research says AI personas miss some groups).

**Merged ideas: whose idea is it?**
Everyone's it came from. A merged idea is labelled "Merged", lists every source idea and its author, and goes through the same safety check and judge as any idea. A person still picks the winner. Merging is blocked once a winner is picked, and blocked ideas can't be merged.

**Does "Improve with AI" change the person's idea?**
No. The improved version is stored next to the original as a suggestion. A person presses "Use this version" or "No thanks". The original text is never changed, and "See the original" is always one click away.

**What does the final check add to the first safety check?**
The first check is fast rules on every idea. The final check runs once, on the exact text the pictures will show: the same rules plus an AI brand-safety review for what rules can't see (misleading claims, unsafe stunts, cultural or legal risks). The worse result wins. "Block" stops pictures. Pictures run it automatically if it is missing or the text changed. Without an AI key only the rules run, and it says so.

**Where do the trends come from?**
Best first: a live web search (only if TAVILY_API_KEY is set, 1 credit a click), else the market-intel tracker's latest findings for that campaign, else the AI's own knowledge. The app always says which ("From a live web search", "From your market intel", or "check before using"). Web text is shown only as text, and links only if they are real http(s) links.

**Can a "Stay away" trend become the moment?**
No (409). A "Join" or "Flip" trend can. Once a person picks it, the moment counts as theirs, so "Try another" never changes it.

**Who sees the trends?**
Everyone on the campaign (they help people pitch). Only the organizer can refresh them.

**What does the Results page show, and to whom?**
Any logged-in user. The experiment headlines (read from `experiments/results/*.json`) and live counts from the app. Idea titles appear only where that person could see them anyway: winners (public) and the AI's top pick only for campaigns they manage.

**Why do iterations 5 to 7 use only clear pairs, and ask twice?**
Only pairs where real readers clearly preferred one headline (|z| ≥ 2.58) are used, so the "real winner" isn't luck. Each pair is asked with A and B swapped, so a judge that always says "A" scores exactly 50%, not more.

**How do the experiments stay cheap and safe?**
About 100 AI calls in total, a hard cap per run (--max-calls), a pause between calls (--sleep), and every reply cached so re-running costs nothing. `--dry-run` checks the pipeline with no AI and writes to a separate `*.dryrun.json` labelled DRY RUN, never to the real result file.

**What can't the 3-crowd test prove?**
The AI headlines were never shown to real readers, so "best idea" is a blind AI judge's estimate, and AI judges tend to like AI text. The script reports how often the judge's favourite came from the AI crowd, so the bias is visible.

## Week of Nov 30: poster studio, fill the gaps, insights, scoreboard, report, iterations 8 to 10

**Is every AI here free?**
Yes, and nothing needs a paid key. Text: Gemini's free tier (`gemini-3.5-flash-lite`). Poster artwork: Cloudflare Workers AI's FLUX.2 [klein] 4B since Dec 1 (FLUX.1 schnell before, now the backup), free within the daily allowance (10,000 "neurons", about 95 pictures a day; on the free plan, requests past the limit simply fail, there is no bill). Web search: Tavily's free plan (1,000 searches a month). With both a Gemini and a Claude key set, the app now uses Gemini; Claude is only a backup and is never needed.

**Why not Leonardo Phoenix on Cloudflare, which draws text better?**
It costs about 25 times more per picture (about 4 free pictures a day). It isn't needed: the poster's words are never drawn by the AI.

**Why does the app type the poster's words instead of the AI?**
Image models misspell and blur text. The app sets the headline, line, button and brand name itself, in real fonts on a canvas, with sizes measured so every word fits. The AI only suggests the words (editable) and paints the artwork. So the words are always sharp, spelled right, and safety-checked like any idea.

**Why only graphic artwork (flat illustration, paper cut, screen print, painted)?**
AI "photos" of people and places look fake and can look like real people. Graphic styles look intentional, carry the brand's colours, and avoid realistic faces. Prompts describe only what is there (simple illustrated figures, plain unmarked surfaces), because image models read "no text" as a hint to add some.

**Where do the poster fonts come from?**
Google Fonts (free, open licence), loaded in the browser like the app's own heading font. Each mood has a font: bold (Anton), classic (DM Serif Display), punchy (Archivo Black), modern (Space Grotesk), friendly (Fredoka); body text in Inter. Offline, similar system fonts stand in, and the studio says so.

**How are the poster's colours kept readable?**
Every text colour is chosen by contrast (WCAG): the text colour must reach 4.5:1 on the background, or the app swaps in a readable one (on the server when saving, and in the preview). The button colour switches when it would vanish into the block behind it.

**Can someone download a poster with blocked words?**
No. Download and print save the design first, and saving runs the safety check. Blocked words are refused (400); "flagged" words are saved with a visible note.

**What is "Fill the gaps"?**
Every idea is sorted into one of 8 fixed kinds (event or pop-up, social challenge, giveaway or sampling, video or story, partnership, cause or community, product or packaging, street or outdoor). A gap is a kind no person tried. "Fill the gaps" asks AI people for ideas of exactly those kinds, so AI adds what the crowd missed instead of more of the same. The kinds are tagged by the AI in batches of 20 (keyword rules without a key), saved, and never re-tagged.

**Why 8 fixed kinds and not kinds the AI invents per campaign?**
Fixed kinds can be compared across campaigns, charted, and tested (iteration 8). Invented kinds would change every time.

**How is the idea map "live"?**
It is worked out by the server from the database on every request, and the page asks again every 10 seconds (only while the tab is visible) and right after any button adds ideas. New dots fade in and the rest slide to make room. "Before AI" shows only people's ideas, so you can see what AI filled in.

**Why are age group and country optional, and who sees them?**
Most people won't want to share them, and the app works without them. They are only ever shown as totals in a campaign's Insights, never next to a name, and they live outside the A1 user record (`/api/me/profile`), so that record keeps exactly its fields. Countries are plain text up to 56 characters (no `<>{}`).

**Is the CSV download safe to open in Excel?**
Yes. It starts with a byte-order mark (so accents show), and any cell that starts with `=`, `+`, `-` or `@` gets a leading `'`, so a malicious idea can't run as a formula.

**What does the scoreboard show?**
Counts only (wins, Top 10 places, average judge score, ideas), never idea text. Usernames are already public in the app. AI people get their own table, so people are compared with people.

**What is the honest gain estimate?**
What testing your top ideas on half your audience is worth, from the Upworthy experiments (iteration 4's best-of-k table), the AI-judge-only result (iteration 5), and a winner's-curse correction (iteration 10: a small test's winner looks better than it is, so the shown gain is shrunk by the factor learned on held-out stories). It always says it is a guide from real headline tests, not a promise for this brand.

**Who can press "Run all experiments", and is it safe?**
Only the grader account (it uses your AI key). The command is fixed (`python -m experiments.run_all`); nothing from the request reaches the shell. One run at a time (409 otherwise). The log is shown to the grader only.

**Why does iteration 9 need no AI?**
It reuses iteration 6's saved votes: it learns each AI reader's track record on half the pairs and weights their votes on the other half, 500 times over. Iteration 10 needs no AI either: it uses the real click data only.

**Why was the Market intel page removed?**
It showed the tracker's news, but nothing in the 6-step flow needed people to read it there, and it made the app feel like two products. The tracker itself stays (iteration 1, `python -m tracker run`, `reports/runN.md`): the trend finder in step 2 still builds on its findings. Its place in the menu went to the AI people page.

**Who can add or change AI people?**
Anyone logged in can see them and add their own (40 per account), by hand or with "Make with AI". Each one can be edited, retired or deleted by whoever added it, or by the grader account; the 24 built-in ones and the ones the AI made for a campaign by the grader only. Every field is checked like an idea (adults only, a made-up first name, no famous people, no markup) and escaped in every prompt, because people now write text the AI reads.

**What happens to old ideas when an AI person is edited, retired or deleted?**
Edits show everywhere that person appears, and new ideas and audience tests use the new version. Retired people keep their old ideas but are never picked again; they can be brought back. Only someone who never gave an idea can be deleted, so no idea ever loses its author.

**Why did the artwork sometimes show wrong words, and what changed?**
Image models draw lettering when a prompt mentions anything that carries writing, and they read "no text" as a hint to add some. Now the prompts never mention text at all: anything that would carry writing (signs, notes, screens, shirts, words in quotes) is taken out of the scene, products are "plain and unlabelled", and the style names avoid words like "poster". The poster's real words are always typed by the app. If a picture still shows stray marks, keep the good ones and redo the rest, or use the app's shapes.

**Why does the app wait before some AI requests?**
Gemini's free tier allows 15 requests a minute. Writing AI people 4 at a time and asking a 12-person audience at once could send 19 in a minute, and the extra ones were refused. Now every text AI request passes one shared gate (`backend/src/ai/providers/pace.js`): up to 14 go straight through in any minute, and the rest wait their turn, so a busy minute is slower instead of failing. `AI_RPM` changes the cap (0 turns it off). Experiments are separate Python scripts that already pause 4 seconds between requests.

**Why did the artwork look unrelated to the idea, and what changed (Dec 1)?**
Three causes. (1) To stop misspelled lettering, the app deleted every sentence of a scene that mentioned anything with writing on it (shirts, signs, screens, cards...), which often left only "simple figures far away, empty sky". (2) One of the 4 styles, "Bold shapes", was abstract on purpose. (3) FLUX.1 schnell is the smallest FLUX model. Now: things that usually carry writing are swapped for plain look-alikes instead (a jersey becomes a plain top, a banner plain bunting), and only sentences about the writing itself are dropped; the brand name is taken out (models paint it, misspelled); the scene comes first and the fixed ending is one short sentence; colours are named ("bright orange") instead of codes the model can't read; the 4th style is "Painted" instead of abstract shapes (the studio's own Shapes option still exists); and the default model is FLUX.2 [klein] 4B. It costs about the same share of Cloudflare's free 10,000 daily neurons as FLUX.1 schnell (about 104 vs 96 per 1024 x 1024 picture, so about 95 a day) and is two years newer. Bigger models (FLUX.2 klein 9B, Lucid Origin) would allow only 3 to 7 free pictures a day, and Gemini's image model isn't on the free API tier. If FLUX.2 klein fails for any reason other than the key or the daily allowance, FLUX.1 schnell is tried once, and each picture is labelled with the model that drew it. The poster's words are still typed by the app.

**What did the Dec 7 test campaign find?**
A test campaign (Levain Bakery, finals week, 25 ideas with 2 off-brief and 4 risky on purpose) was run through the app's own code without live AI. It found and fixed: the "never" list warned on every idea that mentioned "students" (6 of 21 fair ideas); a one-sentence picture scene with "a banner that says GOOD LUCK" was dropped whole (now only the words go); light colours were called "very pale orange" (now cream and beige); the AI people's prompt asked for "a rough cost", which invited made-up prices (now: plain words, no made-up numbers). Two gaps are left as found so the numbers stay honest: the word-based safety check missed a cookie-eating race, and only warned on a "Knicks" idea because those names are not on its list.

**Why is the brand card typed by people now, with a Shuffle button (Dec 8)?**
The AI draft could still make up facts about a brand. Now the organizer types the card. Shuffle fills "stands for", values, personality and the "never" list with random picks from short, friendly lists (the brand name stays, history stays empty), so there is a quick start that is never controversial and never claims facts. The web check and the AI draft were removed.

**Why two scoring buttons (Dec 8)?**
"Top 10 with AI" uses the AI judge; "Offline (no AI)" uses the keyword estimate. If the free AI is out of requests, the offline button still makes a Top 10, labelled "not AI", and the AI button can re-rank later.

**Why new demo data (Dec 8)?**
The old briefs had made-up details (like a budget of €8,000) and odd brand names. Now: 25 campaigns for well-known US brands (demo examples only, not affiliated), 3 owner accounts, 22 closed campaigns with 25 short, plain ideas each and 3 just posted. No budgets, numbers or facts are made up; the ideas range from strong to weak on purpose, so the judge has something to rank.

**Is there a reinforcement learning loop?**
No. Nothing in the app learns from the organizer's picks yet. What exists is the human-in-the-loop flow (AI shortlists, a person picks) and the tracker's agent loop from 1B. Learning from human picks and real campaign results is future work.

