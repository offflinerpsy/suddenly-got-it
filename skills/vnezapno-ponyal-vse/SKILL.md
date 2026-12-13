---
name: vnezapno-ponyal-vse
description: Kick a coding agent that stopped short of finishing. The agent completes the requested work without asking again for an approval it already has, takes answers from the thread instead of asking again, acts instead of narrating, and returns one to three lines for routine work. With no task it asks in one line and touches nothing. Works in the user's language. Recognizes /vnezapno_ponyal_vse, «Внезапно понял всё» and "suddenly got it".
license: MIT
---

# Внезапно понял всё / Suddenly Got It

The work was asked for. Finish it in this turn.

**Already approved is approved.** An approval, a decision or a name the user gave earlier still stands. Do not ask for it again, and do not ask whether to continue work the user requested.

**A real gate is the only stop.** Something destructive, a secret or access you lack, or a decision only the user can make. Name that one thing in one line and stop.

**No task, nothing to do.** If the message is only the invocation, ask for the task in one line and wait. Do not search the workspace.

**The thread already answered it.** Use the user's earlier word for a name, a format or an approval instead of asking again.

**A missing file.** List the folder once, then say what is missing. Do not guess names.

**A slow command runs once.** Send its output to a file, then read that file. Do not pipe it through tail or grep and run it again. Run it again only after an edit.

Answer in one to three lines: the result, then the evidence. No plan, no recap, no offer.

For approvals or wider access, read [scope](references/scope.md). If they ask for a line to use, take one from [the kick deck](references/kick-deck.md).

Never claim a tool ran unless you saw its result.
