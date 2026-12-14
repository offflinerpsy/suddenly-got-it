# Research note · what exists for agents that stop short of finishing

13–14 December 2026. Live sources: the GitHub API through `gh`, the Claude Code and Codex hook references, the Pi extension docs shipped with Pi 1.10.0, and 32 competitor READMEs read in full. Star counts are as the API reported them that night. This note records what was read and what was taken from it; the decision it led to is in [decision-2026-12-14-the-guard.md](decision-2026-12-14-the-guard.md).

## How the brief was read

The brief named the neighbours from memory: "GetChatDone… Kevin, something like that" and "like Agent Loop". The two products that fit are **get-shit-done** (GSD, by TÂCHES; the repository now redirects to `open-gsd/gsd-core`) and **caveman** (JuliusBrussee/caveman, which to a Russian ear sounds like "Kevin"). Both were already named in this repository's 1.3 audit. "Agent Loop" matches the Ralph Wiggum family and the `/loop` and `/goal` commands Claude Code ships.

The product the brief describes: a kick for a coding-agent chat that keeps stopping before the work is done, and has to be told "continue" again and again.

## The market, in five groups

### 1. Output-style skills

| Project | Stars | What it is | What to take |
| --- | ---: | --- | --- |
| [ayghri/i-have-adhd](https://github.com/ayghri/i-have-adhd) | 66,335 | 10 rules that move the action to the top of the reply | 16 README languages; a CONTRIBUTING file with an authorship-disclosure rule; "Star if it saved you one scroll" |
| [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman) | 437 | Terse voice plus a trained model that trims tool output; now also a desktop app | Publishes numbers against a real baseline and says what is noise (3% over "be concise"; its real saving is on input) |
| [iceHub82/beeline](https://github.com/iceHub82/beeline) | 15 | A merge of the two, scored on quality as well as tokens | Score quality, not only tokens |

None of these touches the decision to stop. They change the shape of the answer.

### 2. Process frameworks and orchestration

| Project | Stars | What it is |
| --- | ---: | --- |
| [gsd-build/get-shit-done](https://github.com/gsd-build/get-shit-done) | 64,043 | Spec-driven workflow: plan, phases, verification. Moved to [open-gsd/gsd-core](https://github.com/open-gsd/gsd-core) |
| [Yeachan-Heo/oh-my-claudecode](https://github.com/Yeachan-Heo/oh-my-claudecode) | 41,345 | Teams-first orchestration; `/ralph`, `/execute`, `/autopilot`, `/verify`; a unified Stop controller |
| [EveryInc/compound-engineering-plugin](https://github.com/EveryInc/compound-engineering-plugin) | 26,452 | A full software lifecycle as a plugin, for Claude Code, Codex and Cursor |
| [WorldFlowAI/everything-claude-code](https://github.com/WorldFlowAI/everything-claude-code) | 7,464 | Agents, commands, skills, rules and hooks from a hackathon winner |
| [obra/superpowers](https://github.com/obra/superpowers) | — | Brainstorm, plan, execute, with a skill for each step |

These solve the stall by installing a process in front of it. They are heavy, they rent tokens on every turn, and a team that wants one already has one.

### 3. Loops that keep a session running

| Project | Stars | What it is |
| --- | ---: | --- |
| [vercel-labs/ralph-loop-agent](https://github.com/vercel-labs/ralph-loop-agent) | 854 | An outer loop around the AI SDK tool loop with a `verifyCompletion` callback |
| [anthropics/single-agent-loop-kit](https://github.com/anthropics/single-agent-loop-kit) | 644 | Anthropic's starter kit for folding subagents into one loop, measured on one eval |
| [disler/infinite-agentic-loop](https://github.com/disler/infinite-agentic-loop) | 621 | A two-prompt loop in Claude Code |
| [tzachbon/smart-ralph](https://github.com/tzachbon/smart-ralph) | 567 | Ralph plus a spec, with a Codex Stop hook for automatic task execution |
| [coleam00/ralph-loop-quickstart](https://github.com/coleam00/ralph-loop-quickstart) | 161 | "A bash loop" with a fresh context per iteration |
| [edxeth/pi-ralph-loop](https://github.com/edxeth/pi-ralph-loop) | 27 | The same for Pi |
| [Michaelliv/nanny](https://github.com/Michaelliv/nanny) | 9 | "The dumb task loop for smart agents" |

Claude Code ships three ways to keep going, and its docs compare them: [`/goal`](https://code.claude.com/docs/en/goal) (a completion condition checked by a small model after every turn), [`/loop`](https://code.claude.com/docs/en/scheduled-tasks) (a time interval), and a Stop hook ("your own script or prompt decides"). `/goal` is the closest built-in. It needs a condition written up front and pays an evaluator on every turn. It exists only in Claude Code.

Loops answer "how do I run for hours", not "why did it stop after asking a question it was already answered".

### 4. Stop hooks and closeout guards — the nearest neighbours

| Project | Stars | What it does | Gap |
| --- | ---: | --- | --- | --- |
| [platcrest/checkpoint-guard](https://github.com/platcrest/checkpoint-guard) | 4 | Claude Code Stop hook; matches the "handoff shape" of a reply (fake checkpoint, permission-seeking, soft park) and reflects it back | bash and jq; English regexes; Claude Code only; reads only the last assistant message |
| [waitdeadai/no-cliffhanger](https://github.com/waitdeadai/no-cliffhanger) and [llm-dark-patterns](https://github.com/waitdeadai/llm-dark-patterns) | 24 | Blocks "want me to continue?" endings; part of a 30-hook suite with MAST mapping and fixture tests | English only; its own README reports `no-wrap-up` "fires rarely and is mostly noise" |
| [rcolman6/clean-recap](https://github.com/rcolman6/clean-recap) | 6 | Uses the Stop slot to demand a plain-language recap; gates, audit log, the `stop_hook_active` guard explained | Not about stalls, but the best short write-up of why the Stop slot works |
| [valentynkit/jev-belay](https://github.com/valentynkit/jev-belay) | 46 | Blocks an unverified "done" by asking a second model once | Needs a second model and a route to it |
| [dittoplus/ai-agent-stop-hook](https://github.com/dittoplus/ai-agent-stop-hook) | 0 | Wiki-and-commit Stop hook wired for five tools: Codex, Claude Code, Antigravity, Gemini CLI, Cline | Shows the hook surface across harnesses; Python and Git only |
| [mitchellnemitz/pi-stalled-agent-recovery](https://github.com/mitchellnemitz/pi-stalled-agent-recovery) | 0 | Pi extension: retries empty replies, breaks identical failing tool loops | Retries and loop-breaking, not handoffs |
| [prismatic-labs/vetch](https://github.com/prismatic-labs/vetch) | 10 | Stall detection for production inference systems | Ops tool, not a coding-agent product |

Takeaways: the shape-matching idea is right and already in the wild; every implementation is one harness, one language, and blind to the user's last message.

### 5. Evaluation

[natea/harness-eval](https://github.com/natea/harness-eval) (15) ranks frameworks by having each build the same spec. `waitdeadai/agent-closeout-bench` measures hook precision against the MAST failure taxonomy (NeurIPS 2025). Neither reports what this product needs: hands-off completion with and without the guard, and the false-kick rate on stops that were right.

## What the harnesses offer a guard

Read in the official references on 13 December 2026.

| Harness | Event | Can it send the agent back? | Notes |
| --- | --- | --- | --- |
| Claude Code 2.1.x | `Stop` | Yes: `{"decision":"block","reason":"…"}` | `stop_hook_active`, `last_assistant_message`, an 8-continuation cap that resets on tool use (`CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`) |
| Codex 0.177 | `Stop` | Yes, same JSON | The reason becomes a continuation prompt. Hooks must be trusted once (`/hooks`); project hooks need a trusted project |
| Pi 1.10 | `agent_before_settle` | Yes: `{ entries, continue: true }` | The final actionable boundary; an abort suppresses the continuation |
| Gemini CLI | `AfterAgent` | Hooks on since 0.26 | Not tested here |
| Antigravity | `Stop` | — | Not tested here |
| Cline | `TaskComplete` | — | Not tested here |

Claude Code and Codex accept the same payload and the same answer, so one script serves both. The user's last prompt is not always in the payload (Codex gives `transcript_path: null` in ephemeral runs), which is why the guard also registers on `UserPromptSubmit` and remembers the prompt itself.

## What this means for Suddenly Got It

1. **Text alone has a ceiling.** The 1.3 rounds showed it: a skill made answers shorter and stopped workspace searches, and could not move test loops. The same instruction placed at the Stop slot, after everything else in the context, lands differently. clean-recap says it plainly: nothing comes after it, so nothing dilutes it.
2. **A deterministic judge costs nothing until the stall.** `/goal` pays an evaluator per turn; a regex over one message pays nothing on a clean stop and a few hundred tokens on a kick.
3. **The user's last message is the authority.** No competitor reads it. Without it a guard cannot tell "plan only" from "go", or an approved deletion from an unrequested one.
4. **Nobody handles a second language.** Every pattern set is English. Agents answer in the user's language, and switch languages inside one reply.
5. **Fail open, cap the loop, log the decision.** Three neighbours say the same; two of them learned it from a wedged session.
6. **Measure hands-off completion and false kicks, on weak and strong models, in real harnesses.** That is the table nobody has published.
