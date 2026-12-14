#!/usr/bin/env node
// Suddenly Got It · stop guard for Claude Code and Codex.
// Usage in settings: node "<this file>"  (reads the Stop payload on stdin, writes the verdict on stdout)
import { readStdin, decide, logLine } from "./lib.mjs"

try {
  const raw = await readStdin()
  const { out } = decide(raw.trim() ? JSON.parse(raw) : {})
  process.stdout.write(JSON.stringify(out) + "\n")
} catch (e) {
  // Fail open: never say anything that could keep a session from ending.
  try { logLine({ action: "error", error: String(e?.message || e).slice(0, 200) }) } catch { /* ignore */ }
  process.stdout.write("{}\n")
}
