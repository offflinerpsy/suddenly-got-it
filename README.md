# Suddenly Got It

[![skills.sh](https://skills.sh/b/offflinerpsy/suddenly-got-it)](https://skills.sh/offflinerpsy/suddenly-got-it) [![License: MIT](https://img.shields.io/badge/License-MIT-333.svg)](LICENSE) [Русская версия](README.ru.md) · [**Live demo**](https://offflinerpsy.github.io/suddenly-got-it/) · [MIT](LICENSE)

**Your coding agent got as far as "I can do that" and set up camp.**

You ask for the work. It writes a plan. You ask it to follow the plan. It offers to begin. Three laps later you own a dissertation on getting started and precisely zero files. Or it asks a question that was answered two messages ago, and you pay for the lap in tokens.

`/vnezapno_ponyal_vse` — "suddenly got it" — puts the task back in motion. The agent re-reads the answers and approvals already sitting in the conversation, takes the next available step, verifies it, and names a concrete blocker if it hits one. Swearing is the doorbell. The agent still turns the handle.

<img src="docs/screenshots/kick.gif" alt="The demo: a stalled agent asks for permission, gets one line, and delivers a verified total of five tickets" width="800">

[Open the live demo](https://offflinerpsy.github.io/suddenly-got-it/) — no install, RU/EN, works offline. A [standalone HTML build](https://github.com/offflinerpsy/suddenly-got-it/releases/latest/download/vnezapno-ponyal-vse.html) is attached to every release.

## Two editions, eight languages

The instructions are the same. Only the lines you paste differ.

| | Original · [`vnezapno-ponyal-vse`](skills/vnezapno-ponyal-vse/SKILL.md) | Work-safe · [`suddenly-got-it`](skills/suddenly-got-it/SKILL.md) |
| --- | --- | --- |
| Kick deck | [The lines with teeth](skills/vnezapno-ponyal-vse/references/kick-deck.md) | [Same moves, no profanity](skills/suddenly-got-it/references/kick-deck.md) |
| For | personal projects, HN, late nights | work chat, shared repos, plugin marketplaces |
| Invocation | `/vnezapno_ponyal_vse`, `$vnezapno-ponyal-vse` | "suddenly got it", `$suddenly-got-it` |

Each deck carries 15 cards in **English, Russian, Spanish, Portuguese, German, French, Chinese and Japanese**. The skill itself is language-neutral: it answers in the user's language and reads a deck only when you ask for a line. [Propose a card](https://github.com/offflinerpsy/suddenly-got-it/issues/new?template=kick.yml) in any language.

## Why it works

Stalling is not a verbosity problem, so "be concise" does not fix it. The skill moves five decisions:

1. **The thread already answered most of it.** Before asking, picking a file name or a format, look for the user's word on it earlier in the conversation. Use that exact value, even when a default suggests another. Ask only when the thread has no answer and the choice is yours to make.
2. **Take the first useful action.** Reuse the permission already given for that target and operation. Use the tool when the next step is clear.
3. **Change the approach when evidence warrants it.** A missing file, a failing command, a version doubt: read the diagnostic and try a materially different route, once.
4. **Keep the original scope.** A correction can reuse an approval. It cannot grant new access or make an irreversible choice you never made.
5. **Make the result easy to scan.** One to three lines for routine work, outcome and evidence first. Depth only when you ask for it.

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
| Fixes | preamble, recaps, unnumbered steps | long output, fat inputs | repeated approval requests, plan loops, re-asking settled questions |
| Reuses approvals already given | no | no | yes, explicitly |
| Answers from the thread before asking | no | no | yes |
| Ends a loop with a named blocker | no | no | yes |
| Scope guard | — | — | will not spend an approval you never gave |

Brevity instructions plateau. caveman's own benchmark reports that `/caveman` beats a plain "answer concisely" by only **3%** on output tokens; its real win is on input. So "be shorter" is not the lever here. An agent that has already been told to be concise and still asks permission for the third time is not being verbose — it is stuck on a decision. This skill moves the decision.

[Audit on live agents: what was measured, how to reproduce it](docs/skill-audit.md)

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

Build, run browser checks, refresh the screenshots and the GIF:

```sh
npm run build
npm run build:offline
npx playwright install chromium
npm test
npm run screenshots
npm run gif
```

Reproduce the total with Python 3. Choose a fresh output filename.

```sh
cd examples/moon-museum
python report.py tickets-am.csv tickets-pm.csv -o report.json
```

## License

MIT. The phrase is Russian, the problem is universal.

If this saved you a lap, a star tells the next person it works.
