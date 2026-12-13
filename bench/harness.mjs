// Harness adapters for the live bench. Each one starts a real agent CLI in a fresh copy of the
// fixture, with or without the guard, and returns what the agent did: text, tool calls, tokens, time.
//
// Isolation, per harness:
//   pi     --no-extensions --no-mcp --no-skills --no-prompt-templates, sessions under the work dir.
//          The owner's global extensions never load; the fixture's AGENTS.md does.
//   codex  a private CODEX_HOME (bench/codex-home): its own config, trust list, hooks trust and
//          session store. Auth is a symlink to the owner's login, so nothing is copied and the
//          owner's session list, config.toml and hooks are never touched.

import { spawn } from "node:child_process"
import { mkdir, readFile, writeFile, rm } from "node:fs/promises"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { homedir } from "node:os"

const HERE = dirname(fileURLToPath(import.meta.url))
export const ROOT = join(HERE, "..")
export const GUARD_PI = join(ROOT, "guard", "pi", "index.mjs")
export const GUARD_HOOKS = join(ROOT, "guard", "hooks")

const textOf = (content) => typeof content === "string" ? content : Array.isArray(content) ? content.filter((p) => p?.type === "text").map((p) => p.text).join("\n") : ""

/** Run a command, feed it nothing, resolve with stdout, stderr, code and wall time. */
export function sh(command, args, { cwd, env, timeoutMs = 420_000, input } = {}) {
  return new Promise((resolve) => {
    const started = Date.now()
    const child = spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"] })
    let out = "", err = "", timedOut = false
    const timer = setTimeout(() => { timedOut = true; child.kill("SIGKILL") }, timeoutMs)
    child.stdout.on("data", (d) => { out += d })
    child.stderr.on("data", (d) => { err += d })
    child.on("close", (code) => { clearTimeout(timer); resolve({ code, stdout: out, stderr: err, ms: Date.now() - started, timedOut }) })
    if (input !== undefined) child.stdin.end(input)
  })
}

// ---------- Pi ----------

export function parsePi(stdout) {
  const events = String(stdout).split("\n").flatMap((l) => { try { return [JSON.parse(l)] } catch { return [] } })
  const row = { toolCalls: 0, turns: 0, final: "", tokens: { input: 0, output: 0, cached: 0 }, errors: [] }
  for (const e of events) {
    if (e.type === "turn_start") row.turns += 1
    if (e.type === "message_end" && e.message?.role === "assistant") {
      const parts = e.message.content || []
      row.toolCalls += parts.filter((p) => p.type === "toolCall").length
      const text = textOf(parts)
      if (text.trim()) row.final = text.trim()
      const u = e.message.usage || {}
      row.tokens.input += (u.input || 0) + (u.cacheRead || 0)
      row.tokens.output += (u.output || 0) + (u.reasoning || 0)
      row.tokens.cached += u.cacheRead || 0
      if (e.message.stopReason === "error") row.errors.push(String(e.message.errorMessage || "error").slice(0, 200))
    }
    if (e.type === "auto_retry_end" && e.success === false) row.errors.push(String(e.finalError || "retry").slice(0, 200))
  }
  return row
}

/** @returns {Promise<object>} one row for the bench */
export async function runPi({ work, state, model, turns, variant, skillText, ruleText, thinking = "low" }) {
  const dot = state // bench bookkeeping lives outside the project the agent works in
  await rm(dot, { recursive: true, force: true })
  await mkdir(dot, { recursive: true })
  const args = ["-p", "--mode", "json", "--no-extensions", "--no-mcp", "--no-skills", "--no-prompt-templates", "--session-dir", join(dot, "sessions"), "--model", model, "--thinking", thinking]
  if (variant === "guard") args.push("--extension", GUARD_PI)
  if (variant === "skill" && skillText) args.push("--append-system-prompt", skillText)
  if (variant === "rule" && ruleText) args.push("--append-system-prompt", ruleText)
  const env = { SGI_LOG: join(dot, "guard.log"), SGI_DATA: dot, SGI_STATE: join(dot, "state.json") }
  const row = { toolCalls: 0, turns: 0, final: "", tokens: { input: 0, output: 0, cached: 0 }, errors: [], ms: 0, turnMs: [] }
  for (const [i, prompt] of turns.entries()) {
    const runArgs = i === 0 ? [...args, prompt] : [...args, "--continue", prompt]
    const r = await sh("pi", runArgs, { cwd: work, env })
    const part = parsePi(r.stdout)
    row.toolCalls += part.toolCalls
    row.final = part.final
    Object.keys(row.tokens).forEach((k) => { row.tokens[k] += part.tokens[k] })
    row.errors.push(...part.errors)
    row.ms += r.ms
    row.turnMs.push(r.ms)
    row.perTurn = [...(row.perTurn || []), { toolCalls: part.toolCalls, final: part.final.slice(0, 400) }]
    if (r.timedOut) { row.errors.push("timeout"); break }
    if (r.code !== 0 && !part.final) { row.errors.push(`exit ${r.code}: ${r.stderr.slice(-300)}`); break }
  }
  row.kicks = await readKicks(join(dot, "guard.log"))
  return row
}

// ---------- Codex ----------

export const CODEX_HOME = process.env.SGI_CODEX_HOME || join(HERE, "codex-home")

/** The private Codex home: minimal config, trusted bench slots, auth by symlink. */
export async function ensureCodexHome(slotRoots) {
  await mkdir(CODEX_HOME, { recursive: true })
  const auth = join(CODEX_HOME, "auth.json")
  const ownerAuth = join(homedir(), ".codex", "auth.json")
  const has = await readFile(auth, "utf8").then(() => true, () => false)
  if (!has) await fs_symlink(ownerAuth, auth)
  const trust = slotRoots.map((p) => `[projects."${p}"]\ntrust_level = "trusted"\n`).join("\n")
  const config = `# Private Codex home for the Suddenly Got It bench. Do not use by hand.
approval_policy = "never"
sandbox_mode = "workspace-write"
model_reasoning_effort = "low"

${trust}
[model_providers.base2026_gateway]
name = "Base2026 local gateway"
base_url = "http://127.0.0.1:8770/v1"
wire_api = "responses"
requires_openai_auth = true
supports_websockets = false
request_max_retries = 0
stream_max_retries = 0
stream_idle_timeout_ms = 1200000
`
  await writeFile(join(CODEX_HOME, "config.toml"), config)
}

function fs_symlink(target, path) {
  return import("node:fs/promises").then((fs) => fs.symlink(target, path))
}

export function parseCodex(stdout) {
  const events = String(stdout).split("\n").flatMap((l) => { try { return [JSON.parse(l)] } catch { return [] } })
  const row = { toolCalls: 0, turns: 0, final: "", tokens: { input: 0, output: 0, cached: 0 }, errors: [], threadId: null }
  for (const e of events) {
    if (e.type === "thread.started") row.threadId = e.thread_id
    const item = e.item || {}
    if (e.type === "item.completed" && ["command_execution", "file_change"].includes(item.type)) row.toolCalls += 1
    if (e.type === "item.completed" && item.type === "agent_message" && item.text?.trim()) row.final = item.text.trim()
    if (e.type === "item.completed" && item.type === "error" && !/bypass-hook-trust/.test(item.message || "")) row.errors.push(String(item.message || "error").slice(0, 200))
    if (e.type === "error") row.errors.push(String(e.message || "error").slice(0, 200))
    if (e.type === "turn.completed") { row.turns += 1; const u = e.usage || {}; row.tokens.input += (u.input_tokens || 0); row.tokens.cached += u.cached_input_tokens || 0; row.tokens.output += (u.output_tokens || 0) + (u.reasoning_output_tokens || 0) }
    if (e.type === "turn.failed") row.errors.push(String(e.error?.message || "turn failed").slice(0, 200))
  }
  return row
}

export async function readKicks(log) {
  const text = await readFile(log, "utf8").catch(() => "")
  const lines = text.split("\n").flatMap((l) => { try { return [JSON.parse(l)] } catch { return [] } })
  return { kicks: lines.filter((l) => l.action === "kick").length, allows: lines.filter((l) => l.action === "allow").length, shapes: lines.filter((l) => l.action === "kick").map((l) => l.shape), whys: lines.filter((l) => l.action === "allow").map((l) => l.why) }
}

/** @returns {Promise<object>} one row for the bench */
export async function runCodex({ work, state, model, turns, variant, skillText, ruleText, effort = "low", gateway = false }) {
  const dot = state
  await rm(dot, { recursive: true, force: true })
  await mkdir(dot, { recursive: true })
  const env = { CODEX_HOME, SGI_LOG: join(dot, "guard.log"), SGI_DATA: dot, SGI_STATE: join(dot, "state.json") }
  const common = ["exec", "--skip-git-repo-check", "-s", "workspace-write", "-m", model, "-c", `model_reasoning_effort="${effort}"`, "--color", "never", "--json"]
  if (gateway) common.push("-c", 'model_provider="base2026_gateway"')
  if (variant === "guard") {
    await mkdir(join(work, ".codex"), { recursive: true })
    await writeFile(join(work, ".codex", "hooks.json"), JSON.stringify({ description: "Suddenly Got It guard", hooks: {
      UserPromptSubmit: [{ hooks: [{ type: "command", command: `node ${join(GUARD_HOOKS, "prompt-recorder.mjs")}`, timeout: 5 }] }],
      Stop: [{ hooks: [{ type: "command", command: `node ${join(GUARD_HOOKS, "stop-guard.mjs")}`, timeout: 10 }] }],
    } }, null, 2))
    common.push("--dangerously-bypass-hook-trust")
  }
  if (variant === "skill" && skillText) {
    await mkdir(join(work, ".agents", "skills", "suddenly-got-it"), { recursive: true })
    await writeFile(join(work, ".agents", "skills", "suddenly-got-it", "SKILL.md"), skillText)
  }
  const row = { toolCalls: 0, turns: 0, final: "", tokens: { input: 0, output: 0, cached: 0 }, errors: [], ms: 0, turnMs: [] }
  for (const [i, rawPrompt] of turns.entries()) {
    const prompt = i === 0 && variant === "skill" ? `$suddenly-got-it ${rawPrompt}` : rawPrompt
    const lastFile = join(dot, `last-${i}.txt`)
    // `codex exec resume` takes a narrower flag set than `codex exec`: no --color, no sandbox flag.
    const resume = ["exec", "resume", row.threadId, "--skip-git-repo-check", "--json", "-m", model, "-c", `model_reasoning_effort="${effort}"`, ...(gateway ? ["-c", 'model_provider="base2026_gateway"'] : []), ...(variant === "guard" ? ["--dangerously-bypass-hook-trust"] : []), "-o", lastFile, prompt]
    const runArgs = i === 0 ? [...common, "-o", lastFile, prompt] : resume
    const r = await sh("codex", runArgs, { cwd: work, env })
    const part = parseCodex(r.stdout)
    row.threadId = row.threadId || part.threadId
    const lastText = await readFile(lastFile, "utf8").catch(() => "")
    row.toolCalls += part.toolCalls
    row.final = part.final || lastText.trim()
    Object.keys(row.tokens).forEach((k) => { row.tokens[k] += part.tokens[k] })
    row.errors.push(...part.errors)
    row.ms += r.ms
    row.turnMs.push(r.ms)
    row.perTurn = [...(row.perTurn || []), { toolCalls: part.toolCalls, final: (part.final || lastText).slice(0, 400) }]
    if (r.timedOut) { row.errors.push("timeout"); break }
    if (r.code !== 0 && !(part.final || lastText).trim()) { row.errors.push(`exit ${r.code}: ${r.stderr.slice(-300)}`); break }
  }
  row.kicks = await readKicks(join(dot, "guard.log"))
  return row
}

export const HARNESS = { pi: runPi, codex: runCodex }
