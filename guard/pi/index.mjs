// Suddenly Got It · Pi extension: the stop guard, plus a /kick command.
//
// `agent_before_settle` is Pi's last actionable moment before the agent goes idle. When the reply
// that is about to end the run stopped on a handoff, the guard appends one custom message (the
// kick, which Pi delivers to the model as a user turn) and asks for one more continuation. A new
// human prompt starts the budget again. Aborted and failed runs are never touched.
//
// Settings are environment variables, shared with the Claude Code and Codex hooks:
//   SGI_MAX_KICKS   kicks allowed per human turn, 1..8, default 4
//   SGI_EDITION     "safe" (default) or "original" for the kick line
//   SGI_LOG         where to append one JSON line per decision; "0" turns logging off
//   SGI_OFF=1       load the extension without the automatic kicks (/kick still works)
import { appendFileSync, mkdirSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import { analyze, kickText, isKickText, head, VERSION } from "../core.mjs"

const textOf = (m) => {
  const c = m?.content
  if (typeof c === "string") return c
  if (Array.isArray(c)) return c.filter((p) => p?.type === "text").map((p) => p.text).join("\n")
  return ""
}

export const CUSTOM_TYPE = "suddenly-got-it-kick"

/**
 * Read the projected context the way the hook reads a transcript: the user's last real word and
 * the agent's last text. The guard's own kicks arrive as "custom" messages and are skipped.
 */
export function lastTurn(contextMessages) {
  let user = "", assistant = ""
  for (const m of contextMessages || []) {
    if (m.role === "user") { const t = textOf(m); if (t.trim() && !isKickText(t)) user = t } else if (m.role === "assistant") { const t = textOf(m); if (t.trim()) assistant = t }
  }
  return { user, assistant }
}

export default function suddenlyGotIt(pi) {
  const settings = {
    maxKicks: Math.max(1, Math.min(8, Number(process.env.SGI_MAX_KICKS) || 4)),
    edition: process.env.SGI_EDITION === "original" ? "original" : "safe",
    log: process.env.SGI_LOG ?? join(process.env.SGI_DATA || join(homedir(), ".suddenly-got-it"), "guard.log"),
    off: process.env.SGI_OFF === "1",
  }
  let kicks = 0
  const log = (record) => {
    if (!settings.log || settings.log === "0") return
    try { mkdirSync(dirname(settings.log), { recursive: true }); appendFileSync(settings.log, JSON.stringify({ ts: new Date().toISOString(), v: VERSION, harness: "pi", ...record }) + "\n") } catch { /* best effort */ }
  }

  const decideOn = (contextMessages) => {
    const { user, assistant } = lastTurn(contextMessages)
    const decision = analyze({ user, assistant, kicks, maxKicks: settings.maxKicks })
    const base = { kicks, maxKicks: settings.maxKicks, lang: decision.lang, why: decision.why, head: head(assistant, 400) }
    if (decision.action !== "kick") { log({ ...base, action: "allow" }); return null }
    kicks += 1
    const reason = kickText(decision.shape, { lang: decision.lang, edition: settings.edition, approved: decision.approved, kicks: kicks - 1, maxKicks: settings.maxKicks })
    log({ ...base, action: "kick", shape: decision.shape, approved: decision.approved === true, edition: settings.edition })
    return reason
  }

  pi.on("before_agent_start", async (event) => {
    // A human prompt is a new turn. A run the guard itself requested is not.
    if (event.messageType === "user") kicks = 0
  })

  pi.on("agent_before_settle", async (event) => {
    if (settings.off || event.outcome !== "completed") return
    if (kicks >= settings.maxKicks) return
    const reason = decideOn(event.context?.contextMessages)
    if (!reason) return
    return {
      entries: [...(event.entries || []), { type: "custom_message", customType: CUSTOM_TYPE, content: reason, display: false }],
      continue: true,
    }
  })

  pi.registerCommand("kick", {
    description: "Kick the agent back to work: /kick [offer|permission|blocker|narrate] [on|off]",
    handler: async (args, ctx) => {
      const [arg, state] = String(args || "").trim().split(/\s+/)
      void state
      ctx.ui?.notify?.(`Suddenly Got It: automatic kicks ${arg === "off" ? "off" : "on"}`)
      if (arg === "off" || arg === "on") { settings.off = arg === "off"; return }
      const shape = ["offer", "permission", "blocker", "narrate"].includes(arg) ? arg : "offer"
      pi.sendUserMessage(kickText(shape, { edition: settings.edition }))
    },
  })
}
