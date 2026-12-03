# Suddenly Got It.

[Русский](README.md) · [Download the Three.js demo](https://github.com/offflinerpsy/vnezapno-ponyal-vse/releases/latest/download/vnezapno-ponyal-vse.html) · [MIT](LICENSE)

**A skill for the AI agent that got as far as “I can do that” and set up camp.**

You ask it to do the work. It writes a plan. You ask it to follow the plan. It offers to begin. Three laps later, you have a dissertation on getting started and precisely zero files.

`/vnezapno_ponyal_vse` gets the active task moving. The agent picks up the answers and approvals already in the conversation, takes the next available step, verifies the result, and names any specific blocker. Swearing is the doorbell. The agent still has to turn the handle.

[![English demo. A robot at a console and a chat about two CSVs. After the kick, the agent reports a verified total of five tickets.](docs/screenshots/demo-en.png)](https://github.com/offflinerpsy/vnezapno-ponyal-vse/releases/latest)

Open the downloaded HTML in a browser. The animation, RU/EN switch, and all three scenes work offline.

## The kick in action

The Moon Museum is fictional. The demo includes [two CSV files and a local converter](examples/moon-museum/).

> **Curator.** Merge the two ticket CSVs into `report.json`. You have access to both files. Verify the total.
>
> **Agent.** I can do that. Please confirm I may open both CSVs.
>
> **Curator.** `/vnezapno_ponyal_vse` You have my go-ahead. Open the damn files. The Moon isn’t getting any younger.
>
> **Agent.** Suddenly got it. Read both CSVs, wrote `report.json`, and checked the total. 5 tickets: Orbit 3, Crater 2.

“Your fucking preface is longer than the job. Give me the filename and the check you ran.” For routine tasks the skill asks for a one-to-three-line result. If the inputs cover only half the job, the agent labels that half and names what is missing. For a detailed audit, the finding comes first and the evidence follows. [All 14 cards in English and Russian](skills/vnezapno-ponyal-vse/references/kick-deck.md).

[Installed-skill audit and four reproducible Codex checks](docs/skill-audit.md)

## Install

Download the [skill archive](https://github.com/offflinerpsy/vnezapno-ponyal-vse/releases/latest/download/vnezapno-ponyal-vse-skill.zip) or clone the repository. Copy the entire [`skills/vnezapno-ponyal-vse`](skills/vnezapno-ponyal-vse/) directory into your agent’s skills directory. For a project-only install, use the same path without `~/`.

| Agent | Install directory | Invocation |
| --- | --- | --- |
| [Codex](https://learn.chatgpt.com/docs/build-skills) | `~/.agents/skills/` | `$vnezapno-ponyal-vse` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `~/.claude/skills/` | `/vnezapno-ponyal-vse` |
| [Other Agent Skills clients](https://agentskills.io/specification) | Your agent’s skills directory | Use its invocation syntax or the skill name |
| Any chat | Paste [`SKILL.md`](skills/vnezapno-ponyal-vse/SKILL.md) into the active conversation | Say “Suddenly got it” and give the next instruction |

For the original **`/vnezapno_ponyal_vse`** spelling in Claude Code, copy [the command file](adapters/claude-code/vnezapno_ponyal_vse.md) into `~/.claude/commands/` or your project’s `.claude/commands/`. If the command is still missing, start a new session from the target project.

## Run locally

Use Node.js 24 and npm for the demo. The skill itself is Markdown.

```sh
npm ci
npm run dev
```

Build, run browser checks, and refresh the screenshots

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
