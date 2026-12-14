#!/usr/bin/env node
// Suddenly Got It · prompt recorder for the UserPromptSubmit event of Claude Code and Codex.
// Remembers the user's last real prompt per session so the Stop guard can read the user's word
// even when the harness hands over no transcript. Prints nothing and never changes the prompt.
import { readStdin, rememberPrompt } from "./lib.mjs"

try {
  const raw = await readStdin()
  rememberPrompt(raw.trim() ? JSON.parse(raw) : {})
} catch { /* fail open: silence */ }
process.stdout.write("")
