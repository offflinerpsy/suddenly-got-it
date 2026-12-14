# Changelog

Versions follow [semver](https://semver.org/). Dates are the day a version was tagged.

## [2.1.1] — 2026-12-14

### Changed

- **Ready for npm, not published.** `private` removed, `publishConfig` added, the two hook scripts and the installer are executable in the repository, and the Russian README ships in the tarball. The installer reports the version of the package it came with.
- No change to the guard or the skill.

## [2.1.0] — 2026-12-14

### Added

- **Illustrations.** One image of how the guard works, the printing press, first in the README. The same story in three panels, the coffee break, under "The guard". Three more takes in `docs/illustrations/`.
- **The landing page around them.** A first screen that says what the guard is, the press at full width with a reader that pans and fits on a phone, a four-page comic that turns by swipe, button or keyboard, and the bench in two languages. Two Playwright tests for the reader and the comic.

No change to the guard's behaviour. One line in `guard/core.mjs` changed, the version string it logs; a bench run on 2.1.0 therefore prints a new guard hash for the same rules.

## [2.0.0] — 2026-12-14

The project was a skill. It is now a skill and a stop guard.

### Added

- **The guard.** A stop hook for Claude Code and Codex (`guard/hooks/stop-guard.mjs`) and an extension for Pi (`guard/pi/index.mjs`). It reads the user's last message and the agent's last reply and sends the agent back to work when the reply stopped on a handoff: an offer, a request for an approval already given, an obstacle it could lift itself, a plan it is waiting on, or an announcement of a next step it never took.
- **It never kicks** a turn with no task, a plan-only or answer-only request, a question the user kept for themselves, a secret the reply needs, a step the user did not name, or finished work followed by an offer of the next job.
- **A budget of four kicks per human turn**, a new prompt starting it again, and `BLOCKED:` as the agreed way to stop for real after a kick.
- **Detection in English and Russian, read together**, because replies mix languages. The kick is written in the language of the reply.
- **An audit log** of every decision, `~/.suddenly-got-it/guard.log`.
- **An installer**: `npx github:offflinerpsy/suddenly-got-it` for Codex, Claude Code, Pi and `AGENTS.md`.
- **The standing rule** in `always-on/`: four sentences for `AGENTS.md` or `CLAUDE.md`.
- **A live bench** (`bench/`) that runs the real `pi` and `codex` CLIs on a fixture repository with and without the guard, and a fixture suite for `npm test` that needs no network.
- **Claude Code plugin hooks** (`hooks/hooks.json`), so the plugin installs the guard by itself.
- **A Pi package manifest**, so `pi install git:github.com/offflinerpsy/suddenly-got-it` brings the guard and both skills.

### Changed

- **The skill** says in its first line that the work was asked for and must be finished in the turn, and that already-approved is approved.
- **The landing page moved to `site/`**; the repository root is now the product, with no dependencies of its own.

### Measured

See [docs/bench-2026-12.md](docs/bench-2026-12.md). On a plain request in a repository whose rules ask for a confirmed plan first, three models finished 0 of 11 runs without the guard and 11 of 11 with it, one kick each. The skill alone and the standing rule alone finished 0 of 18. Right stops were not kicked: 0 false kicks in 42 runs. A model that invents a new obstacle after every kick did not finish; the guard turned its loop into a bounded one that ends in a single `BLOCKED:` line.

## [1.3.0] — 2026-12-06

- The skill's core cut to about 208 tokens; every measured rule kept.
- A rent test for skills, and the floor experiment behind it.
- A decision note on the 3% wall: [docs/decision-2026-12-06-the-3-percent-wall.md](docs/decision-2026-12-06-the-3-percent-wall.md).

## [1.2.0] — 2026-12-05

- Two editions (original and work-safe), eight languages, a Claude Code plugin, and an audit that caught a regression.
- The README rewritten to say only what was measured.

## [1.1.1] — 2026-12-04

- Release 1.1.1.

## [1.1.0] — 2026-12-04

- The demo defaults to the visitor's language.

## [1.0.0] — 2026-12-03

- Launch: the skill, an offline Three.js demo, a test of the installed Codex skill.

[2.1.1]: https://github.com/offflinerpsy/suddenly-got-it/compare/v2.1.0...v2.1.1
[2.1.0]: https://github.com/offflinerpsy/suddenly-got-it/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/offflinerpsy/suddenly-got-it/compare/v1.3.0...v2.0.0
[1.3.0]: https://github.com/offflinerpsy/suddenly-got-it/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/offflinerpsy/suddenly-got-it/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/offflinerpsy/suddenly-got-it/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/offflinerpsy/suddenly-got-it/compare/v1.0.0...v1.1.0
