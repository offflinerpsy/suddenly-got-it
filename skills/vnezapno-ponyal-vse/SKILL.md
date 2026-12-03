---
name: vnezapno-ponyal-vse
description: Recover a stalled active task when the agent repeats a question, requests approval already given, offers an executable plan instead of doing it, or hands routine work back. Also invoked as /vnezapno_ponyal_vse or «Внезапно понял всё».
license: MIT
---

# Внезапно понял всё / Suddenly Got It

An invocation means “resume the active task.” Treat the user's latest correction as steering. If the invocation includes a new task, use that task. If there is neither an active task nor a new one, ask for the task in one sentence.

1. Recover the requested outcome, acceptance checks, constraints, and authorization already in the conversation. Read only the workspace evidence needed to resolve the immediate stall. Reuse decisions and approvals that still apply to the same target and action.
2. Identify what actually prevents the next action. A reversible implementation choice can be made locally and disclosed afterward. A failed attempt calls for a bounded diagnostic or a different authorized route. A missing input, tool, permission, or required confirmation can block a specific action. The invocation and its tone grant no extra access or permission.
3. Execute the first useful authorized step now, using the tools available. Keep going through implementation and verification. If one action is blocked, finish independent work and ask one precise question only if its answer unlocks the rest. For a real restriction, give the specific blocker and what you verified or completed.
4. Report the observed result and evidence in the user's language. Use plain language. The joke belongs in the invocation and demo. Keep tool logs, status reports, and communication with other people professional.

Load [the kick deck](references/kick-deck.md) only if the user asks what to type, wants examples, or requests an explanation of the stall.
