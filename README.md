# Suddenly Got It

[Русская версия](README.ru.md) · [**Live demo**](https://offflinerpsy.github.io/suddenly-got-it/) · [MIT](LICENSE)

**Your coding agent got as far as "I can do that" and set up camp.**

You ask for the work. It writes a plan. You ask it to follow the plan. It offers to begin. Three laps later you own a dissertation on getting started and precisely zero files.

`/vnezapno_ponyal_vse` — "suddenly got it" — puts the task back in motion. The agent re-reads the answers and approvals already sitting in the conversation, takes the next available step, verifies it, and names a concrete blocker if it hits one. Swearing is the doorbell. The agent still turns the handle.

[![Live demo: a robot at a console, a chat about two CSVs, and a verified total of five tickets](docs/screenshots/demo-en.png)](https://offflinerpsy.github.io/suddenly-got-it/)

No install needed — [open the demo](https://offflinerpsy.github.io/suddenly-got-it/). Animation, RU/EN switch, and all three scenes run without a network. A [standalone HTML build](https://github.com/offflinerpsy/suddenly-got-it/releases/latest/download/vnezapno-ponyal-vse.html) is attached to every release.

## The kick in action

The Moon Museum is fictional. The demo ships [two CSV files and a local converter](examples/moon-museum/).

> **Curator.** Merge the two ticket CSVs into `report.json`. You have access to both files. Verify the total.
>
> **Agent.** I can do that. Please confirm I may open both CSVs.
>
> **Curator.** `/vnezapno_ponyal_vse` You have my go-ahead. Open the damn files. The Moon isn't getting any younger.
>
> **Agent.** Suddenly got it. Read both CSVs, wrote `report.json`, and checked the total. 5 tickets: Orbit 3, Crater 2.

"Your fucking preface is longer than the job. Give me the filename and the check you ran." For routine tasks the skill asks for a one-to-three-line result. If the inputs cover only half the job, the agent labels that half and names what is missing. For a detailed audit, the finding comes first and the evidence follows. [All 14 cards in English and Russian](skills/vnezapno-ponyal-vse/references/kick-deck.md).

[Installed-skill audit and four reproducible Codex checks](docs/skill-audit.md)

## How this differs from i-have-adhd and caveman

Both are good. Neither solves this problem, because this one is not a verbosity problem.

| | [i-have-adhd](https://github.com/ayghri/i-have-adhd) | [caveman](https://github.com/JuliusBrussee/caveman) | Suddenly Got It |
| --- | --- | --- | --- |
| Target | shape of the answer | token bill | the agent's decision to act |
| Fixes | preamble, recaps, unnumbered steps | long output, fat inputs | repeated approval requests, plan loops |
| Reuses approvals already given | no | no | yes, explicitly |
| Ends a loop with a named blocker | no | no | yes |
| Scope guard | — | — | will not spend an approval you never gave |

Brevity instructions plateau. caveman's own benchmark reports that `/caveman` beats a plain "answer concisely" by only **3%** on output tokens; its real win is on input. So "be shorter" is not the lever here. An agent that has already been told to be concise and still asks permission for the third time is not being verbose — it is stuck on a decision. This skill moves the decision.

## Install

One line, Codex:

```sh
git clone https://github.com/offflinerpsy/suddenly-got-it.git /tmp/sgi \
  && mkdir -p ~/.agents/skills \
  && cp -r /tmp/sgi/skills/vnezapno-ponyal-vse ~/.agents/skills/
```

Claude Code: same command with `~/.claude/skills/` instead of `~/.agents/skills/`. Or grab the [skill archive](https://github.com/offflinerpsy/suddenly-got-it/releases/latest/download/vnezapno-ponyal-vse-skill.zip) and drop the folder in by hand. For a project-only install, use the same paths without `~/`.

| Agent | Install directory | Invocation |
| --- | --- | --- |
| [Codex](https://learn.chatgpt.com/docs/build-skills) | `~/.agents/skills/` | `$vnezapno-ponyal-vse` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `~/.claude/skills/` | `/vnezapno-ponyal-vse` |
| [Other Agent Skills clients](https://agentskills.io/specification) | Your agent's skills directory | Its invocation syntax, or the skill name |
| Any chat | Paste [`SKILL.md`](skills/vnezapno-ponyal-vse/SKILL.md) into the conversation | Say "Suddenly got it" and give the next instruction |

For the original **`/vnezapno_ponyal_vse`** spelling in Claude Code, copy [the command file](adapters/claude-code/vnezapno_ponyal_vse.md) into `~/.claude/commands/` or your project's `.claude/commands/`. If the command is still missing, start a new session from the target project.

## Run locally

Node.js 24 and npm for the demo. The skill itself is Markdown.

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

## License

MIT. The phrase is Russian, the problem is universal.
