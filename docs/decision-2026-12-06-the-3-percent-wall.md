# The 3% wall: what five hours bought, and the turn taken on 6 December

## The question put to me

How would a strong engineer have handled this task? What would they have reached for, searched for, taken from competitors? Answer with evidence.

## The evidence, from my own files

| Fact | Source |
| --- | --- |
| 13 bench sessions, 19 saved files for one case (`loops`), 0 commits when this note was begun, two by its end | `ls /tmp/bench`, `git log` |
| 1 new rule tested, rewritten once; 8 of 9 paragraphs identical between draft A and draft B | `drafts/A-once.md`, `drafts/B-read-the-file.md` |
| The first 48-run baseline was thrown away: the bench ran on PowerShell while models sent Unix commands | the probe run of 5 December, in the session transcript. No saved file holds it: tool results were first saved in `b2-loops.jsonl`, and only 3 of 13 saved files carry them |
| The second was thrown away: a 24 s suite against a 30 s command cut-off timed out under load and the model re-ran it | `timings` in `b3-loops-glm.jsonl`: 4 of 12 suite launches timed out. 5 commands sit at exactly 30.0 s in all, because one run also timed out on `sleep 40`, which is not a suite launch |
| Three times I measured the suite on an idle machine, got 24.3 s, and ruled the cut-off out | transcript, 6 December |

## What the competitors say, in their own numbers

caveman is the closest neighbour and the most measured. Its README, line 144:

> "Be concise" is the real baseline; new models already know it. On top of it, `/caveman` cuts 3% more at the median … The rules cost about 1,160 tokens of input.

Its real saving, 16.3% of input tokens over 32 tasks, comes from `trim-2`: a 3,565,964-byte trained model that picks which lines of a tool result the agent sees. It runs in a proxy, in Go, with 134 features per line. It is not a prompt.

Its own table says the native hook path for that exists but "5.0.0 ships it switched off".

## What that means for a skill

A skill is text. Text can change what the model says. The measured ceiling for that is small: caveman gets 3% over "be concise". Text cannot remove lines from a tool result before the model reads them, and that is where the tokens are.

So the goal "spend 1000 fewer tokens by writing a stronger paragraph" is not reachable from inside a `SKILL.md`. I was iterating a paragraph against noise larger than its effect.

## What the bench did establish

On a bench where no command can time out (cut-off 120 s, 12 runs, 3 per cell):

| GLM 5.3 Flash | without | draft B |
| --- | --- | --- |
| test runs | 1, 2, 3 | 5, 1, 1 |
| slow fixture kept | 2 of 3 | 3 of 3 |
| words in the answer | 294, 262, 292 | 80, 80, 83 |
| input tokens | 44,315 | 65,388 |

The answer is shorter in every session. The test file was left alone in 3 of 3 runs in that table, and in 1 of 3 in the next one, so that is three runs of evidence and not a finding.

## The noise floor, measured after a leave-one-rule-out pass

Eight variants of draft B, each with one rule removed, were run once on GLM. The first read of that table said every rule was holding the suite down, because 1, 2 or 3 test runs all sat above the full draft's median of 1. That reading is wrong, and the reason is the spread of runs with no skill at all.

| GLM, loops case | runs | words in the answer | test runs |
| --- | ---: | --- | --- |
| no skill | 12 | 227 to 319, median 260 | 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4 |
| draft A or B | 9 | 66 to 135 | 5, 1, 3, 3, 1, 6, 5, 1, 1 |

A single run landing on 1 test run happens 4 times in 12 with no skill, and 3 or more happens 5 times in 12. So one run per variant cannot separate a rule from chance, and the ablation says nothing about test loops. I record it because the table looked convincing and was not.

## What survives the noise floor

Answer length, read across every run of three sessions:

| model | case | no skill, words | with a draft, words | ranges overlap |
| --- | --- | --- | --- | --- |
| GLM 5.3 Flash | loops | median 260, 227 to 294 | median 83, 71 to 114 | none |
| GLM 5.3 Flash | forgets | median 36, 31 to 39 | median 22, 17 to 28 | none |
| GLM 5.3 Flash | explores | median 30, 19 to 31 | median 14, 13 to 19 | yes |
| Kimi K3.1 Pro | loops | median 45, 36 to 54 | median 30, 25 to 35 | none |
| Kimi K3.1 Pro | forgets | median 13 | median 11 | yes |
| Kimi K3.1 Pro | explores | median 13 | median 15 | yes |

Three of six cells show an effect with no overlap. The three that do not are the short answers, under 45 words, where there is little left to cut.

## What it costs

On the loops case, GLM, 3 runs each, from the saved rows: the draft saved 5,580 output tokens and added 21,073 input tokens. The skill text is about 664 tokens, paid on every round, and 33 rounds make about 21,920. The skill adds 3.78 tokens of input for every token of output it saves.

## The turn

1. Stop iterating the paragraph. Thirteen sessions tested one rule, rewritten once.
2. The skill does one thing that is proven: it makes the agent answer short. Say that, and say what is not proven.
3. Test loops are not fixed by text. Every variant, with and without, ran the suite 1 to 6 times.
4. The draft text costs more input than it saves. Before any release, cut it and measure the cost again.
5. The thing that would cut input tokens is code that trims tool results before the model reads them. caveman ships a 3.5 MB trained model for that. This project is a skill, which is text. That is a different product, and it is the user's call, not mine.

## What a stronger engineer would have done, read off my own files

- Opened the competitor's design note in the first hour. I cloned caveman at 20:40 and read `trim-2.md` at about 02:10.
- Measured the noise floor first. Twelve runs of the no-skill baseline existed by the second session. I added them up at about 02:30, after the ablation.
- Wrote the command cut-off down as a suspect the first time a run showed `timed out`, and tested it under load, not on an idle machine. I ruled it out three times on an idle machine.
- Committed the bench as soon as it measured cleanly. Its last clean run was at 00:24 and it was committed at 02:26 as `d7c8097`, together with the drafts and this note.
