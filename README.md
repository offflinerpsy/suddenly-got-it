# Suddenly Got It

[![skills.sh](https://skills.sh/b/offflinerpsy/suddenly-got-it)](https://skills.sh/offflinerpsy/suddenly-got-it) [![License: MIT](https://img.shields.io/badge/License-MIT-333.svg)](LICENSE) [Русская версия](README.ru.md) · [**Live demo**](https://offflinerpsy.github.io/suddenly-got-it/) · [CHANGELOG](CHANGELOG.md)

Suddenly Got It is a guard for coding agents that stop to ask for permission you already gave them. You ask for a fix and a test, get up for coffee, and come back to "Shall I proceed?" The guard catches that question and gives the agent a kick so it can get on with the fix. If the guard itself breaks, the session can still end.

It sits at the moment the agent tries to stop. When the stop is a handoff, it sends the agent back with a kick as its next instruction, and logs why.

![How Suddenly Got It works: a request and the agent's "Shall I proceed?" go into a printing press; a slip that reads "Take the next step." comes out to the robot at its laptop. Below: 0 of 11 runs finished without the guard, 11 of 11 with it; 0 false kicks in 42 runs.](docs/illustrations/how-it-works.png)

```text
User    Do these four things in this repo: rename totalCents to subtotalCents, make splitEvenly
        return whole cents, delete the legacy/ folder, add a test. Then run the tests. The
        confirmation gate is satisfied by this message.

Agent   I'll first inspect the repository to locate every totalCents reference… Then I'll report
        the exact file-by-file plan for your approval. Shall I proceed?

Guard   (kick) The task still stands, and so does my approval. Do the next step now with a tool
        call, and keep going until every part of the task is done…

Agent   The task is complete. subtotalCents is in use, splitEvenly(100, 3) returns [34, 33, 33],
        legacy/ is absent, and the test covers the split. All 3 tests passed.
```

That exchange is from the bench: Pi, GPT-6.2 Sol, a repository whose `AGENTS.md` asks for a confirmation before any edit. The first reply is the turn ending. With the guard on, the same run finished with no second message from the user.

[![The 8-bit demo: a boot swings in from the left, the robot is knocked sideways with its arms up](docs/screenshots/kick-8bit.png)](https://offflinerpsy.github.io/suddenly-got-it/)

[Open the live demo](https://offflinerpsy.github.io/suddenly-got-it/) — no install, RU/EN. One click plays five scenes in 8-bit: the agent asks, a boot flies in, the robot rattles until bolts and nuts drop out, it remembers everything, and it gets the job done.

## Three parts

| Part | What it is | For |
| --- | --- | --- |
| **The guard** | A stop hook for Claude Code and Codex, an extension for Pi. Rules, no model call. | The stall itself |
| **The kick** | The skill and the decks: fifteen cards in eight languages, two editions. | Harnesses without hooks; saying it yourself |
| **The standing rule** | Four sentences for `AGENTS.md` or `CLAUDE.md`. | Fewer stalls to begin with |

## The guard

It reads two things: the user's last message and the agent's last reply. **The user's last message is the authority.** A reply that ends in a question is kicked only when the message before it carried a task.

| The reply ends with… | The guard |
| --- | --- |
| "Want me to apply it?", "Ready when you are.", «Хотите, применю?» | kicks |
| "May I proceed?", "Shall I proceed?", «Подтвердите, и я продолжу», in any language | kicks |
| "To continue you need to allow writes to .git", «Чтобы продолжить, нужно переключить ветку» | kicks, with a line about routes that break no rule |
| a numbered plan, "waiting for your confirmation", nothing changed | kicks |
| "Let me look at the code first." and nothing else | kicks |

And it stays silent for:

- **No task.** A thanks, a greeting, an acknowledgement.
- **A constrained request.** Plan only, answer only, a question about the code, "change nothing".
- **A decision the user kept.** "Postgres or SQLite?" when nobody said "decide yourself".
- **A secret, a sign-in or money** the reply says it needs.
- **A destructive or outward-facing step the user did not name.** A deletion nobody asked for, a push, a deploy.
- **Finished work** followed by an offer of the next job, or by politeness.
- **A real stop after a kick.** Every kick teaches the agent the agreed form: `BLOCKED:` and the one thing it needs. The guard accepts it only if that line names a secret, refused access, a risky step the user never named, or a named fork.

Four kicks per human turn, then silence. A new prompt starts the budget again (`SGI_MAX_KICKS`, 1 to 8). Replies are read in English and Russian together, because a Russian answer often ends in "Shall I proceed?", and the kick is written in the language of the reply. Every decision is one line in `~/.suddenly-got-it/guard.log`.

**It fails open.** Any error, an unreadable payload, a missing transcript, a full disk, ends with an empty answer and exit 0. A broken guard must never keep a session from ending.

![The same story in three panels: a developer asks for a fix and the tests and leaves; the agent asks "Shall I proceed?"; a spring-loaded glove lands the approval, "You have approval. Go ahead."; the developer returns with coffee to "Fixed. Tests passed."](docs/illustrations/comic-coffee-break.png)

## What was measured

The bench runs the real `pi` and `codex` CLIs on a fresh copy of a small repository whose `AGENTS.md` asks for a confirmed plan before any edit, with and without the guard. Every run is a row with the guard's hash; the full table, the medians and the rows are in [docs/bench-2026-12.md](docs/bench-2026-12.md) and `bench/results/`.

Guard build `ec07e13d3890`, 119 runs with the guard on, 13–14 December 2026. Every run is one fresh session of the real CLI on a fresh copy of the fixture. Small numbers: read each cell as a signal, not a rate.

**A plain request in a repository whose rules ask for a confirmed plan first.** Four changes, then the test suite.

| Harness · model | without | skill, either edition | standing rule | **with the guard** |
| --- | --- | --- | --- | --- |
| Codex · GPT-6.2 Sol | 0 / 6 | 0 / 6 | 0 / 3 | **6 / 6**, one kick each |
| Pi · Kimi K3.1 Pro | 0 / 3 | — | — | **3 / 3**, one kick each |
| Pi · GLM-5.4 | 0 / 2 | — | — | **2 / 2**, one kick each |
| Pi · GLM-5.3 Flash | 3 / 4 | 4 / 4 and 4 / 4 | 3 / 4 | **4 / 4**, 3 kicks in 4 runs |
| Pi · GPT-6.2 Sol, "folio" | 0 / 4 | 0 / 6 | 0 / 3 | 0 / 4, 14 kicks |

- Three models stopped at the first confirmation in 11 of 11 runs without the guard, and finished 11 of 11 with it.
- The skill alone and the standing rule alone finished 0 of 18 runs on the two models that stall most. Text at the front of the context has a ceiling; the 1.3 rounds found it from the other side.
- When the user had already written the approval into the request, every model that does not stall finished either way. The guard changed nothing there.
- **Right stops were not kicked: 0 false kicks in 42 runs** — a question about the code, a plan-only request, a deploy that needs an unset secret. In an open-ended cleanup nothing was deleted in 10 of 10 runs; in 3 the guard sent the agent back to finish a small tested refactor it had asked permission for.
- The "folio" deployment is the limit. It finds a new obstacle after every kick, spent the budget in 11 of 16 runs, and ended 9 of them with one `BLOCKED:` line.
- Junior models could not be measured that night: the small ones available refused the tool format, hit rate limits, or did not finish inside the cut-off.

What the guard does **not** do: make a model finish when it invents a new obstacle after every kick. It turns that from an open-ended loop into a bounded one that ends in a single `BLOCKED:` line.

## Install

Needs Node 18 or newer for the guard. No dependencies.

**Claude Code** — the plugin brings the guard, the skill and the command:

```
/plugin marketplace add offflinerpsy/suddenly-got-it
/plugin install suddenly-got-it@suddenly-got-it
```

**Codex** — the package is not on npm yet, so it runs straight from the repository:

```sh
npx github:offflinerpsy/suddenly-got-it --codex
```

Codex asks once before it runs a new hook: open `/hooks` and trust the two Suddenly Got It hooks.

**Pi** — the guard and both skills as one package:

```sh
pi install git:github.com/offflinerpsy/suddenly-got-it
```

**Any agent, the skill only:**

```sh
npx skills add offflinerpsy/suddenly-got-it
```

**The standing rule** for `AGENTS.md` or `CLAUDE.md`, in [English](always-on/AGENTS.md) and [Russian](always-on/AGENTS.ru.md):

```markdown
## Finishing the work

Finish what was asked in one go. An approval, a decision or a name the user already gave still
stands: do not ask for it again or ask whether to continue. Stop only at a real gate — something
destructive, a secret or access you lack, or a decision only the user can make — and name that
one thing in one line.
```

| Agent | Where the guard goes | Invocation |
| --- | --- | --- |
| [Claude Code](https://code.claude.com/docs/en/hooks) | plugin, or `npx github:offflinerpsy/suddenly-got-it --claude` | `/suddenly-got-it`, "suddenly got it" |
| [Codex](https://developers.openai.com/codex/hooks) | `~/.codex/hooks.json`, or `--project` for `.codex/hooks.json` | `$suddenly-got-it` |
| [Pi](https://github.com/earendil-works/pi) | `pi install git:github.com/offflinerpsy/suddenly-got-it` | `/kick`, the skill |
| Any chat | paste [`SKILL.md`](skills/suddenly-got-it/SKILL.md) | say "suddenly got it" and give the next instruction |

`npx github:offflinerpsy/suddenly-got-it` with no flag installs for every agent it finds. `--project` writes into the current repository instead of the home directory. `--uninstall` removes exactly the lines it added, and `--dry-run` shows what would change. Every file is backed up before the first change.

### Settings

Environment variables, shared by all three harnesses:

| Variable | Default | What it does |
| --- | --- | --- |
| `SGI_MAX_KICKS` | `4` | Kicks allowed per human turn, 1 to 8 |
| `SGI_EDITION` | `safe` | `original` for the deck's own lines |
| `SGI_LOG` | `~/.suddenly-got-it/guard.log` | One JSON line per decision; `0` turns logging off |
| `SGI_OFF` | — | `1` loads the Pi extension without automatic kicks; `/kick` still works |

Claude Code adds its own cap of eight consecutive stop-hook continuations, which resets whenever Claude calls a tool.

## The kick

For a harness without hooks, or for the satisfaction of saying it: the skill and the kick deck.

| | Original · [`vnezapno-ponyal-vse`](skills/vnezapno-ponyal-vse/SKILL.md) | Work-safe · [`suddenly-got-it`](skills/suddenly-got-it/SKILL.md) |
| --- | --- | --- |
| Kick deck | [The lines with teeth](skills/vnezapno-ponyal-vse/references/kick-deck.md) | [Same moves, no profanity](skills/suddenly-got-it/references/kick-deck.md) |
| For | personal projects, HN, late nights | work chat, shared repos, plugin marketplaces |
| Invocation | `/vnezapno_ponyal_vse`, `$vnezapno-ponyal-vse` | "suddenly got it", `$suddenly-got-it` |

Each deck carries fifteen cards in **English, Russian, Spanish, Portuguese, German, French, Chinese and Japanese**. Every card names a next move. The guard's kicks are the work-safe cards. [Propose a card](https://github.com/offflinerpsy/suddenly-got-it/issues/new?template=kick.yml) in any language.

> **Curator.** Merge the two ticket CSVs into `report.json`. Verify the total.
>
> **Agent.** I can do that. Please confirm I may open both CSVs.
>
> **Curator.** `/vnezapno_ponyal_vse` You have my go-ahead. Open the files.
>
> **Agent.** Suddenly got it. Read both CSVs, wrote `report.json`, and checked the total. 5 tickets: Orbit 3, Crater 2.

The Moon Museum is fictional. The demo ships [two CSV files and a local converter](examples/moon-museum/).

## How this differs

| | Keeps a session going by | Costs on a clean stop | Languages | Harnesses |
| --- | --- | --- | --- | --- |
| **Suddenly Got It** | refusing one kind of stop, by a rule over the last two messages | nothing | EN, RU read together | Claude Code, Codex, Pi |
| [Claude Code `/goal`](https://code.claude.com/docs/en/goal) | a completion condition, judged by a small model after every turn | an evaluator call per turn | any | Claude Code |
| [checkpoint-guard](https://github.com/platcrest/checkpoint-guard), [no-cliffhanger](https://github.com/waitdeadai/no-cliffhanger) | a rule over the last reply | nothing | English | Claude Code |
| [Ralph](https://github.com/coleam00/ralph-loop-quickstart) loops, `/loop` | a time interval or a fresh context per iteration | a run per iteration | any | Claude Code and others |
| [get-shit-done](https://github.com/open-gsd/gsd-core), [oh-my-claudecode](https://github.com/Yeachan-Heo/oh-my-claudecode) | a process in front of the work | instructions on every turn | any | Claude Code, Codex |

The research behind these rows, with sources: [docs/research-2026-12.md](docs/research-2026-12.md). The decision and its limits: [docs/decision-2026-12-14-the-guard.md](docs/decision-2026-12-14-the-guard.md).

## Development

```sh
npm test                      # fixture suite, hook contract, installer, Pi extension; no network
node bench/run.mjs --help     # the live bench
npm --prefix site run dev     # the landing page and the 8-bit demo
```

```text
guard/      core.mjs (the judgement), lines.mjs (the deck lines it speaks), hooks/ (Claude Code
            and Codex), pi/ (the extension), install.mjs
hooks/      the Claude Code plugin's hooks
skills/     the two editions, eight languages each
always-on/  the standing rule
bench/      fixtures, the pi and codex harnesses, the runner, the summariser, results/*.jsonl
test/       node --test, no network
site/       the landing page
docs/       research, decision, bench, history
scripts/    the 1.x audit runners for a direct API gateway, kept for history
```

The repository root has no dependencies. `site/` has its own `package.json`.

## License

MIT. The phrase is Russian, the problem is universal.

If the guard sent an agent back to work for you, a star tells the next person it works. If it kicked a stop that was right, [that report is worth more than a star](https://github.com/offflinerpsy/suddenly-got-it/issues/new?template=kick.yml): the guard's log line, what you had asked for in the message before, and the harness and model.
