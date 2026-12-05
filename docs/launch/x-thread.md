1/ I wrote a skill for coding agents that stall before starting. Then I tried to measure it.

The stall would not reproduce. 84 seeded runs, three harnesses, three models. They finished the job with and without the skill.

So the README no longer promises that.

2/ Two effects did reproduce. With no task, gpt-6.2-sol in Codex made 6 and 10 tool calls before asking which one. With the skill: 0.

A missing input: 9 reads of invented file names. With the skill: 3.

3/ My first two test runners were broken in ways that looked like success. Both printed confident JSON. Check the runner on an empty thread before you trust its numbers.

4/ Two editions, same instructions: one with profanity, one without. 15 kick lines in 8 languages, loaded only when you ask.

npx skills add offflinerpsy/suddenly-got-it

There is an 8-bit demo. A boot flies in. github.com/offflinerpsy/suddenly-got-it
