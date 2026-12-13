// Suddenly Got It · stop guard logic shared by the Claude Code and Codex hook and by the tests.
//
// Both harnesses run the guard on their `Stop` event, pipe one JSON object to stdin and read one
// JSON object from stdout. An empty object lets the agent stop. `{"decision":"block","reason":"…"}`
// sends it back to work with the reason as its next instruction.
//
// Rules of the road: fail open. Any problem — unreadable input, missing transcript, full disk —
// ends with an empty object and exit 0. A broken guard must never wedge a session.

import { readFileSync, existsSync, mkdirSync, appendFileSync, writeFileSync, renameSync } from "node:fs"
import { homedir } from "node:os"
import { join, dirname } from "node:path"
import { analyze, kickText, isKickText, head, VERSION } from "../core.mjs"

export const VERSION_FULL = VERSION

// ---------- input ----------

export async function readStdin(stream = process.stdin) {
  let text = ""
  stream.setEncoding("utf8")
  for await (const chunk of stream) text += chunk
  return text
}

// ---------- transcripts (read only from the tail; they can be large) ----------

export const readTail = (path, bytes = 512 * 1024) => {
  if (!path || !existsSync(path)) return []
  const buf = readFileSync(path)
  const text = buf.subarray(Math.max(0, buf.length - bytes)).toString("utf8")
  const lines = text.split("\n")
  if (buf.length > bytes) lines.shift() // the first line is probably cut
  const out = []
  for (const line of lines) { try { out.push(JSON.parse(line)) } catch { /* not JSON: skip */ } }
  return out
}

const textOf = (content) => {
  if (typeof content === "string") return content
  if (Array.isArray(content)) return content.filter((p) => p && typeof p.text === "string").map((p) => p.text).join("\n")
  return ""
}

const stripHarnessBlocks = (text) => String(text ?? "")
  .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/gi, " ")
  .replace(/<INSTRUCTIONS>[\s\S]*?<\/INSTRUCTIONS>/g, " ")
  .replace(/<environment_context>[\s\S]*?<\/environment_context>/g, " ")
  .replace(/<user_instructions>[\s\S]*?<\/user_instructions>/g, " ")
  .replace(/^# AGENTS\.md instructions\s*$/gim, " ")
  .trim()

/** Claude Code: one JSON object per line; user and assistant turns under `message`. */
export function fromClaudeCode(rows) {
  let user = "", assistant = ""
  for (const r of rows) {
    if (!r || typeof r !== "object") continue
    const m = r.message
    if (!m) continue
    if (r.type === "user" && m.role === "user" && !r.isMeta) {
      const t = stripHarnessBlocks(textOf(m.content))
      if (t && !isKickText(t) && !/^<(local-command|command-name|command-message|command-args)/.test(t)) user = t
    } else if (r.type === "assistant" && m.role === "assistant") {
      const t = textOf(m.content)
      if (t.trim()) assistant = t
    }
  }
  return { user, assistant }
}

/** Codex: a rollout of `response_item` rows, plus `event_msg` rows that mirror them. */
export function fromCodex(rows) {
  let user = "", assistant = ""
  for (const r of rows) {
    if (!r || typeof r !== "object") continue
    const p = r.payload || {}
    if (r.type === "response_item" && p.type === "message") {
      if (p.role === "user") {
        const t = stripHarnessBlocks(textOf(p.content))
        if (t && !isKickText(t)) user = t
      } else if (p.role === "assistant") {
        const t = textOf(p.content)
        if (t.trim()) assistant = t
      }
    } else if (r.type === "event_msg" && p.type === "user_message" && typeof p.message === "string") {
      const t = stripHarnessBlocks(p.message)
      if (t && !isKickText(t)) user = t
    }
  }
  return { user, assistant }
}

// ---------- kick budget and log ----------

export const dataDir = () => process.env.SGI_DATA || process.env.CLAUDE_PLUGIN_DATA || join(homedir(), ".suddenly-got-it")

export const readState = (file) => { try { return JSON.parse(readFileSync(file, "utf8")) } catch { return {} } }
export const writeState = (file, state) => {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = file + "." + process.pid + ".tmp"
  writeFileSync(tmp, JSON.stringify(state))
  renameSync(tmp, file)
}

export const logLine = (record) => {
  const target = process.env.SGI_LOG ?? join(dataDir(), "guard.log")
  if (!target || target === "0") return
  try { mkdirSync(dirname(target), { recursive: true }); appendFileSync(target, JSON.stringify({ ts: new Date().toISOString(), v: VERSION, ...record }) + "\n") } catch { /* logging is best effort */ }
}

// ---------- the decision ----------

/**
 * Turn a Stop payload into the JSON the harness expects.
 * @param {object} input  the parsed Stop payload
 * @param {object} [io]   seams for the tests: { rows?, state?, now? }
 * @returns {{ out: object, decision: object, user: string, assistant: string, kicks: number }}
 */
export function decide(input, io = {}) {
  const harness = "turn_id" in input || "model" in input ? "codex" : "claude-code"
  const stateFile = process.env.SGI_STATE || join(dataDir(), "state.json")
  const session = String(input.session_id || "unknown")
  const maxKicks = Math.max(1, Math.min(8, Number(process.env.SGI_MAX_KICKS) || 4))
  const edition = process.env.SGI_EDITION === "original" ? "original" : "safe"

  const rows = io.rows || readTail(input.transcript_path)
  const last = harness === "codex" ? fromCodex(rows) : fromClaudeCode(rows)
  const assistant = String(input.last_assistant_message ?? "") || last.assistant
  // The user's word comes from the prompt recorder first (always current), then from the transcript.
  const stored = io.state ?? readState(stateFile)
  const user = stored[session]?.prompt || last.user

  // A fresh human turn reports stop_hook_active false and starts with a full budget.
  let kicks = 0
  let state = stored
  if (input.stop_hook_active === true) kicks = Number(state[session]?.kicks) || 1
  const decision = analyze({ user, assistant, kicks, maxKicks })
  const base = { harness, session, kicks, maxKicks, lang: decision.lang, why: decision.why, head: head(assistant, 400),
    source: stored[session]?.prompt ? "recorder" : last.user ? "transcript" : "none", stopHookActive: input.stop_hook_active === true }

  if (decision.action !== "kick") {
    logLine({ ...base, action: "allow" })
    return { out: {}, decision, user, assistant, kicks }
  }

  const reason = kickText(decision.shape, { lang: decision.lang, edition, approved: decision.approved, kicks, maxKicks })
  // Count only a kick that is about to be delivered; a crash before that cannot spend the budget.
  try {
    state = io.state ?? readState(stateFile)
    ;(io.writeState || writeState)(stateFile, { ...state, [session]: { ...state[session], kicks: kicks + 1, at: (io.now || Date.now)() } })
  } catch { /* no state file: the next stop is treated as the last allowed kick */ }
  logLine({ ...base, action: "kick", shape: decision.shape, approved: decision.approved === true, edition })
  return { out: { decision: "block", reason }, decision, user, assistant, kicks }
}

/**
 * UserPromptSubmit: remember the user's last real prompt for this session, so the Stop hook can
 * read it even when the harness gives no transcript. A new prompt is a new human turn: the kick
 * budget starts again. The guard's own kicks are not the user's word and are never recorded.
 */
export function rememberPrompt(input, io = {}) {
  if (typeof input.prompt !== "string" || !input.prompt.trim() || isKickText(input.prompt)) return false
  const stateFile = process.env.SGI_STATE || join(dataDir(), "state.json")
  const session = String(input.session_id || "unknown")
  const state = io.state ?? readState(stateFile)
  const write = io.writeState || writeState
  try { write(stateFile, { ...state, [session]: { prompt: input.prompt, at: (io.now || Date.now)(), kicks: 0 } }) } catch { return false }
  return true
}
