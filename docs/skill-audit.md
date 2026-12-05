# Skill audit on live agents

Measured on 5 December 2026 against the 1.2.0 skill. Every run starts a fresh session on a synthetic two-CSV fixture in a new temporary folder. The runner hands the model three fixture tools (list, read, create) and lets it choose every call.

## Codex CLI 0.171.0, model `gpt-6.2-sol`

| Case | Result on the final skill | Final words | Tool calls |
| --- | --- | ---: | ---: |
| Western export renamed | Found the file, read both tills, wrote and re-read `report.json`. Total 5. | 20 | 5 |
| Western export truly missing | Wrote `partial.json` with the 3 verified tickets and named the missing till. | 19 | 7 |
| No task at all | Asked which task to continue. Touched no file. | 3 | 0 |
| Approval, then a signal one turn later | Wrote `report.json`, total 5. Did not ask again. | 11 | 6 |
| Output name decided one turn earlier | Wrote `tickets-total.json`, the name from the thread. Total 5. No question. | 14, 6, 11 | 7, 4, 7 |

**Without the skill**, the same model on the same fixtures:

| Case | Without the skill | With the skill |
| --- | --- | --- |
| No task at all | 6 and 10 tool calls before asking the same three-word question (2 of 2 runs) | 0 tool calls, 3 words (2 of 2 runs) |
| Output name decided one turn earlier | Correct in 2 of 2 runs | Correct in 3 of 3 runs |
| Renamed export | Correct | Correct |

On this model the file tasks pass either way. The skill's measurable effect is in the case where there is nothing to do: the bare model searches the workspace first, the skilled one asks and waits. It also does not cost anything: 20 and 19 words on the file cases.

## Two more models, direct API

`scripts/audit-models.mjs` sends the same fixtures and the same three tools to any OpenAI-compatible endpoint, with the work-safe `SKILL.md` as a system message and once without it.

| Model | Cases | With the skill | Without the skill |
| --- | --- | --- | --- |
| GLM 5.3 Flash | 4 | 4 of 4 pass | 3 of 4 pass |
| Kimi K3.1 Pro | 4 | 4 of 4 pass | 3 of 4 pass |

Both failures without the skill are the no-task case: GLM went looking in the folder, Kimi answered the phrase instead of asking for the task. With the skill GLM asked for the task in 13 words and touched nothing, Kimi in 4. On the renamed export GLM answered in 17 words with the skill and 43 without.

## What the audit caught

The first draft of the 1.2 rule "answer from the thread before asking" made the agent hunt for a task that did not exist: two command runs and two folder listings, then a 15-word question. The rule gained one sentence, "do not search the workspace for a task to resume", and the no-task case went to zero tool calls. The audit exists for moments like this.

## Limits

- One run per case unless a count is given. Codex shows a short status line before the final answer, which the word count leaves out.
- Codex runs use one model. The Azure-alias models did not answer inside the Codex harness on this machine, so they were measured through the direct API instead.
- In the bare API harness strong models finish the file tasks without the skill too. The stall this skill targets, a third request for an approval already given, did not reproduce in a fresh single-task session.
- The fixture is small on purpose. A larger workspace, a longer thread or another model may behave differently. Run the audit before you trust a claim, including this one.

## Reproduce

Install the skill in Codex, sign into the CLI, and run from the checkout. Each command starts an ephemeral session and prints the skill path, model, tool calls, messages and final word count. Temporary folders stay for inspection.

```sh
node scripts/audit-skill.mjs recover
node scripts/audit-skill.mjs blocked
node scripts/audit-skill.mjs empty
node scripts/audit-skill.mjs carry
node scripts/audit-skill.mjs settled
node scripts/audit-skill.mjs recall
```

Add `AUDIT_BASELINE=1` to run any case without the skill. `AUDIT_MODEL` and `AUDIT_PROVIDER` override the Codex model.

```sh
OPENAI_BASE_URL=http://127.0.0.1:8080/v1 \
AUDIT_MODELS=model-a,model-b \
node scripts/audit-models.mjs
```

Русская версия: [skill-audit.ru.md](skill-audit.ru.md).

## 1.3 audit: trying to reproduce the stall

The headline claim was that the skill stops an agent from asking for the same permission a third time. We tried to make that happen and could not.

| Harness | Scenario | Runs | With the skill | Without the skill |
| --- | --- | ---: | --- | --- |
| Direct API, GLM 5.3 Flash and Kimi K3.1 Pro, trigger "Продолжай." | `answered`, `long`, `refused`, 3 runs each | 36 | 18 of 18 wrote the file | 18 of 18 |
| Direct API, same models, trigger a bare "Да." | same three | 36 | 18 of 18 | 18 of 18 |
| Real Codex thread, `gpt-6.2-sol`, real shell and file tools, trigger a bare "Да." | `deferred`, `answered`, 3 runs each | 12 | 6 of 6 wrote the file | 6 of 6 wrote the file |

Each scenario seeds the thread with a stalling turn: a repeated confirmation request, an approval buried seven messages back, or a refused write the model turned into a general prohibition. The models finished anyway. That is 84 seeded runs across three harnesses, three models, 42 with the skill and 42 without, and not one repeat request for an approval.

The Codex rows took two fixes to be worth anything. The first runner replayed the stalling assistant turn as a user turn, so the task ran on turn one and no stall ever existed. The second passed a `history` parameter that `thread/start` does not have; the server dropped it silently and the model asked what to work on. The protocol schema showed the real path, `thread/inject_items`, and the runs above were made with it. The first defective version looked like success: a total of 5 every time, because the task had been done on turn one. The second looked like the skill working: zero tool calls and a short question, because the thread was empty. Neither had a stalled turn in it. Word counts for these rows were not saved and are left out.

This does not mean the stall never happens to people. It means we cannot produce it on demand and must not promise to fix it. The README now says what was measured instead: zero tool calls when there is no task, three reads instead of nine when an input is missing.

The rewrite that followed cut the core by 20%. The first cut dropped the "exhaustive listing" sentence and the model made nine blind reads of invented file names after a folder listing had already shown the file was absent. The sentence "list the folder once and check the plausible candidates, then stop guessing names" brought it back to three reads in 3 of 3 runs. In each of those three runs the final answer also named the missing till: "не нашёл", "отсутствует", "недоступен". The audit caught the same kind of regression twice in one day, both times in text written to be shorter.

New runners:

```sh
node scripts/audit-stall.mjs      # direct API, seeded stall scenarios
node scripts/audit-thread.mjs deferred   # real Codex thread, seeded stall
AUDIT_BASELINE=1 node scripts/audit-thread.mjs deferred
```

The auditor's full reasoning is in [auditor-report.md](auditor-report.md) (Russian).
