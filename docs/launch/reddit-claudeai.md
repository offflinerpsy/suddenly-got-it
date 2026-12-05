I tried to prove my agent skill works and found it does less than I claimed

I wrote a skill for coding agents that stall: ask for permission again, offer to start, write a plan for starting. Then I tried to make a model stall so I could measure the fix.

It would not. 84 seeded runs, three harnesses, gpt-6.2-sol, GLM 5.3 Flash and Kimi K3.1 Pro. I seeded threads with a repeated confirmation request, an approval buried seven messages back, a refused write turned into a general prohibition. The models finished the job every time, with and without the skill.

Two things did reproduce:
- No task at all: 6 and 10 tool calls before asking which task, against 0 with the skill.
- A missing input: 9 reads of invented file names, against 3.

So I rewrote the README to say only that. It was not fun. The page used to say "puts the task back in motion" and now it says "stops the wasted work around a task".

The part that surprised me: my first two test runners were broken in ways that looked like success. One replayed the agent's stalling turn as a user turn, so the task ran on turn one. One passed a history parameter the server does not have, so the thread was empty and the model asked what to work on, which looked exactly like the skill working. Both printed confident JSON.

If you are measuring agent behaviour, check the runner on an empty thread first.

Skill and audit: https://github.com/offflinerpsy/suddenly-got-it
