Show HN: Suddenly Got It – a skill for coding agents that search when there is nothing to do

I kept watching my coding agent do busywork: with no task it searched the workspace before asking what I meant, and when a file was missing it tried name after invented name. So I wrote an agent skill and then tried to measure whether it does anything.

What reproduced, on gpt-6.2-sol in Codex CLI 0.171.0, against the installed skill:
- No task: 6 and 10 tool calls before asking which task. With the skill: 0 calls and a three-word question.
- Missing input: 9 reads of invented file names. With the skill: 3 reads, then it named what was missing.
- GLM 5.3 Flash through a direct API: 17 words instead of 43 on a renamed input.

What did not reproduce: the stall I originally wrote it for. I could not make a strong model ask for the same permission twice in 84 seeded runs across three harnesses, with and without the skill. The README says so.

The core is 2.6 KB of Markdown. Two editions with the same instruction body, one with profanity in the kick lines and one without, 15 lines in 8 languages. The lines load only when you ask for one.

Install: npx skills add offflinerpsy/suddenly-got-it
Claude Code: /plugin install suddenly-got-it --marketplace offflinerpsy/suddenly-got-it

There is an 8-bit demo on the page. A boot flies in and the robot rattles until bolts drop out.

https://github.com/offflinerpsy/suddenly-got-it
