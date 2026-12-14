# Contributing

Thank you. Three kinds of help are worth the most here.

## 1. A stall we could not reproduce

Open an issue with the [stall report](https://github.com/offflinerpsy/suddenly-got-it/issues/new?template=kick.yml): what the agent said when it stopped, what you had asked for in the message before, and which harness and model. If the guard was on, add the line it wrote to `~/.suddenly-got-it/guard.log`. A report with those four things becomes a row in the fixture suite.

## 2. A row for the fixture suite

`test/guard/core.test.mjs` holds replies with the user turn that preceded each, labelled kick or leave. A pull request that adds rows is welcome in any language the guard reads (English and Russian). A row that fails is more useful than a row that passes: it shows a shape nobody wrote down yet.

## 3. A number

The bench is public: `node bench/run.mjs --harness pi --model <id> --scenarios strict,bare --variants none,guard --runs 3`. A results file with a model that is not in `docs/bench-2026-12.md`, produced with the guard hash printed in the header, is accepted as evidence. A results file without the hash is not.

## Rules of the road

- **The guard fails open.** A change that can keep a session from ending is not merged, whatever else it does.
- **The user's last message is the authority.** A pattern that kicks a plan-only turn, an answer-only turn or a turn with no task is a bug, even if the reply looks like a handoff.
- **Every new kick line comes from a deck.** `test/guard/hook.test.mjs` fails if a line in `guard/lines.mjs` is not in the kick deck it claims to come from.
- **Claims carry their number.** The README quotes the bench. A sentence about what the guard does needs a row behind it.
- **Say what you are.** If a pull request was written by an agent, name the model and the harness in the description, the way [i-have-adhd](https://github.com/ayghri/i-have-adhd) asks. It helps the reader weigh the change.

## Development

```sh
npm test                 # fixture suite, hook contract, installer, Pi extension; no network
node bench/run.mjs --help
```

Node 18 or newer. No dependencies at the root. The landing page in `site/` has its own `package.json`.

## Publishing

The package is not on npm. It installs from the repository, `npx github:offflinerpsy/suddenly-got-it`, and the owner chose on 14 December 2026 to leave it there for now. If it is published one day, a release has three steps, in this order: the tag, then `npm publish` from that tag, then the GitHub Release with the archives. The version in `package.json` must equal the tag. `npm publish --dry-run` first; the tarball must contain `guard/`, `skills/`, `always-on/`, `commands/`, `hooks/` and the two READMEs, and nothing else. The guard's own `VERSION` in `guard/core.mjs` changes only when its rules change; the installer reports the package version.

## License

MIT. By contributing you agree that your contributions are licensed under the MIT license in `LICENSE`.
