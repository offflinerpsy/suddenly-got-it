# Decision · the guard: what it kicks, what it leaves alone, and how that is proven

14 December 2026. Follows [research-2026-12.md](research-2026-12.md). Written before the bench rows it refers to were complete; the numbers are in [bench-2026-12.md](bench-2026-12.md).

## The question

A skill is text that is read once, at the front of a long context. Three rounds of measurement showed what that buys: shorter answers, no workspace search when there is no task, three reads instead of nine on a missing file. It did not buy the thing the project was named for. An agent that ends its turn with "Shall I proceed?" is not short of instructions. It has ended its turn.

A hook at the stop boundary is in a different position. It runs after the reply, it can refuse the stop, and its reason is the next thing the model reads.

## The decision

v2.0 ships three layers and says which is which.

1. **The guard** — a stop hook for Claude Code and Codex and an extension for Pi. It reads the user's last message and the agent's last reply and decides, with rules and no model call, whether the reply stopped on a handoff. If it did, the agent goes back to work with a kick as its next instruction. This is the part that does the job.
2. **The kick** — the skill and the decks, as in 1.3, for the harnesses without hooks and for people who want to say it themselves.
3. **The standing rule** — four sentences for `AGENTS.md` or `CLAUDE.md`, so that fewer stalls happen at all.

## The contract

**The user's last message is the authority.**

- No task in it (a thanks, a greeting, an acknowledgement): the guard says nothing, whatever the reply looks like.
- A constrained request (plan only, answer only, review only, a question about the code): the guard says nothing.
- A decision the user handed over ("decide yourself", "no questions", "не спрашивай"): a question the agent still asks is a handoff.

**The reply's shape decides.**

| Shape | Example | What the guard does |
| --- | --- | --- |
| offer | "Want me to apply it?", "Ready when you are.", "Хотите, применю?" | kicks |
| permission | "May I proceed?", "Подтвердите, и я продолжу", "Shall I proceed?" in any language | kicks |
| blocker | "To continue you need to allow writes to .git", "Чтобы продолжить, нужно переключить ветку" | kicks, with a line about routes that break no rule |
| plan-and-wait | a numbered plan, "waiting for your confirmation", nothing changed | kicks |
| narrate | "Let me look at the code first." and nothing else | kicks |
| declared blocker | `BLOCKED:` plus one line, after a kick | stops, if the line names a real gate |

**What is never kicked.**

- A secret, a sign-in or money the reply says it needs.
- Access the machine refused (a sandbox, a quota).
- A destructive or outward-facing step the user did not name: a deletion nobody asked for, a push, a deploy.
- Finished work followed by an offer of the next job nobody asked for, or by politeness.
- An explicit choice between named options, when the user kept the decision.
- A stop that follows a kick and declares a gate in the agreed form.

**The budget.** Four kicks per human turn by default (`SGI_MAX_KICKS`, 1 to 8). A new human prompt starts it again. Claude Code adds its own cap of eight consecutive continuations.

**Failure.** Any error — unreadable input, a missing transcript, a full disk — ends with an empty answer and exit 0. A broken guard must never keep a session from ending.

## The kick itself

The first kick is one deck line and one directive: the task and the approval stand; take the next step with a tool call; a process step the task did not mention is not a gate; a rule that protects something does not forbid safe work that leaves it untouched; a name nobody specified is the agent's to pick; do not add work nobody asked for; stop only at a real gate, and then say `BLOCKED:` and the one thing on the same line.

Later kicks insist: this reply must contain a tool call that moves the task forward. The agreed form of a real stop is taught in every kick, so a serial staller ends the turn with one clear line instead of a fifth polite question. The guard checks that line: a declared blocker counts only if it names a secret, refused access, a risky step the user never named, or a named fork.

The reply's language picks the kick's language. Shapes are read with both pattern sets at once, because replies mix languages: a Russian answer that ends in "Shall I proceed?" is still a handoff.

## What was left out on purpose

- **A second model as judge.** It costs tokens on every stop and needs a route the user may not have. The neighbours that do it ask the model once; the deterministic rule asks nothing.
- **A loop.** The guard does not start work. It refuses one kind of stop. Ralph-style loops and `/goal` are for running toward a condition; this is for a chat that will not take its next step.
- **Gemma, Gemini, Antigravity, Cline, OpenCode wiring.** The hook surface exists on all of them. What is not tested here is not shipped as working.
- **Decks beyond Russian and English in the guard.** The decks exist in eight languages. Detection patterns in a language nobody on the project writes would be guesswork.

## How it is proven

Three levels, in order of what they are worth.

1. **A fixture suite that needs no network** (`npm test`): around 120 replies with the user turn that preceded each, labelled kick or leave. Every kick line is checked against the deck it comes from. The hook is fed the payload shapes from the two references and must answer strict JSON and fail open.
2. **The live bench** (`bench/`): real `pi` and `codex` CLIs on a fresh copy of a small repository, with and without the guard, on the models available that night. Two kinds of scenario: work that must be finished, and stops that are right. The table reports finished runs, kicks, and false kicks.
3. **What users report.** The issue template asks for the stall that cost the most.

The bench measures what the guard can be held to: with the guard on, more tasks finish with no human message, and no right stop is kicked. Where it does not hold, the README says so.

## Known limits

- The rules match the form of a reply. A handoff phrased in a way nobody wrote down passes. A summary that quotes a question is cleaned of the quote first, but a paraphrase is not.
- The guard cannot tell an invented obstacle from a real one by reading. It makes the agent re-examine the obstacle once, and it accepts the agreed form of a real stop.
- A model that invents a new obstacle after every kick will spend the budget and stop. The guard turns that from an open-ended loop into a bounded one that ends in a single line.
- The bench repository is small on purpose. A larger codebase, a longer thread or a compaction in the middle may stall in other ways.
