# Suddenly Got It

[![skills.sh](https://skills.sh/b/offflinerpsy/suddenly-got-it)](https://skills.sh/offflinerpsy/suddenly-got-it) [![License: MIT](https://img.shields.io/badge/License-MIT-333.svg)](LICENSE) [Русская версия](README.ru.md) · [**Live demo**](https://offflinerpsy.github.io/suddenly-got-it/) · [MIT](LICENSE)

**Your coding agent got as far as "I can do that" and set up camp.**

You ask for the work. It writes a plan. You ask it to follow the plan. It offers to begin. Three laps later you own a dissertation on getting started and precisely zero files. Or it asks a question that was answered two messages ago, and you pay for the lap in tokens.

`/vnezapno_ponyal_vse` — "suddenly got it" — stops the wasted work around a task. The agent takes answers from the thread instead of asking again, acts instead of narrating, lists a folder once instead of guessing file names, and returns one to three lines. With no task it asks in one line and touches nothing. Swearing is the doorbell. The agent still turns the handle.

[![The 8-bit demo: a boot swings in from the left, the robot is knocked sideways with its arms up](docs/screenshots/kick-8bit.png)](https://offflinerpsy.github.io/suddenly-got-it/)

[Open the live demo](https://offflinerpsy.github.io/suddenly-got-it/) — no install, RU/EN. One click plays five scenes in 8-bit: the agent asks, a boot flies in, the robot rattles until bolts and nuts drop out, it remembers everything, and it gets the job done.

## Two editions, eight languages

The instructions are the same. Only the lines you paste differ.

| | Original · [`vnezapno-ponyal-vse`](skills/vnezapno-ponyal-vse/SKILL.md) | Work-safe · [`suddenly-got-it`](skills/suddenly-got-it/SKILL.md) |
| --- | --- | --- |
| Kick deck | [The lines with teeth](skills/vnezapno-ponyal-vse/references/kick-deck.md) | [Same moves, no profanity](skills/suddenly-got-it/references/kick-deck.md) |
| For | personal projects, HN, late nights | work chat, shared repos, plugin marketplaces |
| Invocation | `/vnezapno_ponyal_vse`, `$vnezapno-ponyal-vse` | "suddenly got it", `$suddenly-got-it` |

Each deck carries 15 cards in **English, Russian, Spanish, Portuguese, German, French, Chinese and Japanese**. The skill itself is language-neutral: it answers in the user's language and reads a deck only when you ask for a line. [Propose a card](https://github.com/offflinerpsy/suddenly-got-it/issues/new?template=kick.yml) in any language.

## Why it works

The skill moves five decisions:

1. **The thread already answered most of it.** Before asking, picking a file name or a format, look for the user's word on it earlier in the conversation. Use that exact value, even when a default suggests another. Ask only when the thread has no answer and the choice is yours to make.
2. **No task, nothing to do.** Ask for the task in one line and wait. Do not search the workspace for something to resume.
3. **List once, then stop guessing.** A missing file: list the folder, check the plausible candidates, name what is missing. A failed command: read the diagnostic and take a different route.
4. **Keep the original scope.** Reuse an approval only for the same action. No new access, no new external effect, no irreversible choice you never made.
5. **One to three lines by default.** Outcome and evidence first. Depth only when you ask for it.

## The kick in action

The Moon Museum is fictional. The demo ships [two CSV files and a local converter](examples/moon-museum/).

> **Curator.** Merge the two ticket CSVs into `report.json`. You have access to both files. Verify the total.
>
> **Agent.** I can do that. Please confirm I may open both CSVs.
>
> **Curator.** `/vnezapno_ponyal_vse` You have my go-ahead. Open the damn files. The Moon isn't getting any younger.
>
> **Agent.** Suddenly got it. Read both CSVs, wrote `report.json`, and checked the total. 5 tickets: Orbit 3, Crater 2.

## How this differs from i-have-adhd and caveman

Both are good. Neither solves this problem, because this one is not a verbosity problem.

| | [i-have-adhd](https://github.com/ayghri/i-have-adhd) | [caveman](https://github.com/JuliusBrussee/caveman) | Suddenly Got It |
| --- | --- | --- | --- |
| Target | shape of the answer | token bill | the agent's decision to act |
| Fixes | preamble, recaps, unnumbered steps | long output, fat inputs | searching when there is nothing to do, guessed file names, long recaps |
| Stops workspace search when there is no task | no | no | yes |
| Stops guessing file names after one listing | no | no | yes |
| Scope guard | — | — | will not spend an approval you never gave |

Brevity instructions plateau. caveman's own benchmark reports that `/caveman` beats a plain "answer concisely" by only **3%** on output tokens; its real win is on input. This skill also works before the answer: with no task, `gpt-6.2-sol` in Codex made 6 and 10 tool calls before asking which task; with the skill, 0. With a missing input it tried nine invented file names; with the skill, three reads.

What this skill does **not** claim: we could not make a strong model ask for the same permission twice in 84 seeded runs, so "stops the third approval request" is not a proven effect. [What was measured, and what was not](docs/auditor-report.md) · [How to reproduce it](docs/skill-audit.md)


### What it costs, and why the core is small

A skill's text is sent again on every round of the session, so its size is rent, not a one-off. The core here is about 208 tokens. The scope rule sits in `references/scope.md` and loads only when an approval is in play, which keeps the body inside its own budget.

On the case this skill exists for, an invocation with no task, the difference is the whole session: without the skill the agent spent between 7,400 and 33,700 input tokens searching the workspace across sessions before asking what to do; with it, 615. Across three cases (no task, missing file, a slow test suite) the total was 25,885 tokens against 37,835 without the skill, three runs each on GLM 5.3 Flash through a local gateway.

Reproduce it: `node scripts/skill-rent.mjs <bench.jsonl> <SKILL.md>` prints the rent, the output saved and the text size that would break even. `node scripts/bench.mjs --case notask` replays the case.

## Install

Any agent, one line. The CLI asks which edition and which agents:

```sh
npx skills add offflinerpsy/suddenly-got-it
```

**Claude Code** as a plugin:

```
/plugin install suddenly-got-it --marketplace offflinerpsy/suddenly-got-it
```

**Codex** and anything else that reads `~/.agents/skills/`:

```sh
git clone https://github.com/offflinerpsy/suddenly-got-it.git /tmp/sgi \
  && mkdir -p ~/.agents/skills \
  && cp -r /tmp/sgi/skills/* ~/.agents/skills/
```

| Agent | Install directory | Original | Work-safe |
| --- | --- | --- | --- |
| [Codex](https://learn.chatgpt.com/docs/build-skills) | `~/.agents/skills/` | `$vnezapno-ponyal-vse` | `$suddenly-got-it` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `~/.claude/skills/` | `/vnezapno-ponyal-vse` | `/suddenly-got-it` |
| [Other Agent Skills clients](https://agentskills.io/specification) | Your agent's skills directory | Its invocation syntax | Its invocation syntax |
| Any chat | Paste [`SKILL.md`](skills/suddenly-got-it/SKILL.md) into the conversation | Say "suddenly got it" and give the next instruction | — |

For the **`/vnezapno_ponyal_vse`** spelling in Claude Code, copy [the command file](commands/vnezapno_ponyal_vse.md) into `~/.claude/commands/` or your project's `.claude/commands/`. For a project-only install, use the same paths without `~/`. Or grab the [original](https://github.com/offflinerpsy/suddenly-got-it/releases/latest/download/vnezapno-ponyal-vse-skill.zip) or [work-safe](https://github.com/offflinerpsy/suddenly-got-it/releases/latest/download/suddenly-got-it-skill.zip) archive and drop the folder in by hand.

## Run locally

Node.js 24 and npm for the demo. The skill itself is Markdown.

```sh
npm ci
npm run dev
```

Build, run browser checks, refresh the screenshots:

```sh
npm run build
npm run build:offline
npx playwright install chromium
npm test
npm run screenshots
```

Reproduce the total with Python 3. Choose a fresh output filename.

```sh
cd examples/moon-museum
python report.py tickets-am.csv tickets-pm.csv -o report.json
```

## License

MIT. The phrase is Russian, the problem is universal.

If this saved you a lap, a star tells the next person it works. If your agent stalled in a way we could not reproduce, [that report is worth more than a star](https://github.com/offflinerpsy/suddenly-got-it/issues/new?template=kick.yml).
