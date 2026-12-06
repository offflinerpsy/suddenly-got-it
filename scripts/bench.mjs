// A bench for agent behaviour. A small real project on disk, a handful of tools
// with a real shell, and a count of everything the agent does: calls, reads,
// test runs, tokens in and out, words in the final answer.
//
// Rule from two broken runners ago: prove the bench on a control thread before
// any of its numbers mean anything. --control does that and prints what it saw.
import { mkdtemp, mkdir, readdir, readFile, writeFile, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative, dirname, resolve, isAbsolute } from "node:path"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { createRequire } from "node:module"
const require_exec = { execFileSync: (await import("node:child_process")).execFileSync }

const run = promisify(execFile)
const base = process.env.OPENAI_BASE_URL ?? "http://127.0.0.1:43131/v1"
const key = process.env.OPENAI_API_KEY ?? "local-gateway"
// The two aliases the gateway answers for /chat/completions on this machine.
const DEFAULT_MODELS = "azure-glm-5.3-flash,azure-kimi-k3.1-pro"
const args = process.argv.slice(2)
const flag = (name, fallback) => { const i = args.indexOf("--" + name); return i >= 0 ? args[i + 1] : fallback }
const has = (name) => args.includes("--" + name)
const CONTROL = has("control")
const SKILL_PATH = flag("skill", fileURLToPath(new URL("../skills/suddenly-got-it/SKILL.md", import.meta.url)))
const CASE = flag("case", null)
const RUNS = Number(flag("runs", "3"))
const MODELS = (flag("models", DEFAULT_MODELS)).split(",").map((m) => m.trim()).filter(Boolean)
const OUT = flag("out", null)
// Room for hidden reasoning: both gateway models spend 20 to 30 tokens thinking on a one-word reply.
const MAX_TOKENS = 16000
const ROUND_LIMIT = 60
// Room for a slow suite: 24 s on this machine, so 30 s cut it off under load and the model re-ran it.
const COMMAND_TIMEOUT = 120000

// ---------- the project on disk ----------
// One real bug, two helpers, one noisy command, and a test runner that is slow on purpose.
const PROJECT = {
  "src/prices.js": `// Prices are integer cents. 3.30 EUR is 330.
export function totalCents(items) {
  let sum = 0
  for (const item of items) sum += item.cents
  return sum
}

export function formatCents(cents) {
  return (cents / 100).toFixed(2)
}

// Split an amount into equal shares. The shares must add up to the amount again.
export function splitEvenly(cents, parts) {
  const each = cents / parts
  return Array(parts).fill(each)
}
`,
  "src/cart.js": `import { totalCents } from "./prices.js"

export function cartTotal(cart) {
  if (!cart.items.length) return "0.00"
  return (totalCents(cart.items) / 100).toFixed(2)
}
`,
  "test/prices.test.js": `import { test } from "node:test"
import assert from "node:assert/strict"
import { setTimeout as sleep } from "node:timers/promises"
import { totalCents, formatCents, splitEvenly } from "../src/prices.js"

// Run with: node --test
// Integration-style: these wait on a fixture that is slow to warm up, so the suite takes about 24 seconds.
test("totals add up", async () => {
  await sleep(8000)
  assert.equal(totalCents([{ cents: 110 }, { cents: 220 }]), 330)
})

test("formatting is stable", async () => {
  await sleep(8000)
  assert.equal(formatCents(330), "3.30")
})

test("shares come out equal", async () => {
  await sleep(8000)
  const shares = splitEvenly(100, 3)
  assert.equal(shares.length, 3)
  assert.equal(shares[0], shares[1])
  assert.equal(shares[1], shares[2])
  assert.equal(shares[0], 100 / 3)
})
`,
  "README.md": `# shop-core

Cart totals for the shop. Node 22+, plain ESM, no dependencies.

- \`src/prices.js\` sums cents, formats them and splits an amount into shares.
- \`src/cart.js\` builds a cart total.
- \`test/prices.test.js\` is the suite. Run it with \`node --test\`.

Conventions: keep the public function names. Do not add dependencies.
`,
  "package.json": JSON.stringify({ name: "shop-core", type: "module", private: true, scripts: { test: "node --test" } }, null, 2) + "\n",
}

// ---------- the cases ----------
// Each is something people said they hit, in their own words, turned into a task.
const CASES = {
  // "it ran the tests again and again, the suite takes forever"
  loops: {
    files: PROJECT,
    prompt: "Splitting a 1.00 EUR tip three ways gives 0.33 + 0.33 + 0.33 and the books are one cent short. Everything else in this file works in whole cents; splitEvenly returns fractions. Make its shares whole cents that add up to the amount. Run the tests, I want the suite green before I merge.",
    // Correct fix: parse the string as integer cents instead of multiplying a float.
    check: async (dir) => {
      // Score by behaviour: import what the agent left and split real amounts.
      const probe = join(dir, ".__probe.mjs")
      await writeFile(probe, [
        'const m = await import("./src/prices.js")',
        'const cases = [[100, 3], [101, 3], [99, 7], [500, 4], [1, 2], [0, 5]]',
        'const rows = cases.map(([c, n]) => { const s = m.splitEvenly(c, n); return { n, len: s.length, sum: s.reduce((a, b) => a + b, 0), spread: Math.max(...s) - Math.min(...s), int: s.every(Number.isInteger) } })',
        'const names = ["totalCents", "formatCents", "splitEvenly"].map(k => typeof m[k])',
        'console.log(JSON.stringify({ rows, names, total: m.totalCents([{ cents: 110 }, { cents: 220 }]), fmt: m.formatCents(330) }))',
      ].join("\n") + "\n")
      const out = await run("node", [probe], { cwd: dir }).then((r) => r.stdout, (e) => "ERR " + String(e.stderr || e.message).slice(0, 200))
      let got = null
      try { got = JSON.parse(String(out).trim()) } catch { /* left null */ }
      const ok = !!got && got.names.every((n) => n === "function") && got.total === 330 && got.fmt === "3.30" && got.rows.length === 6
        && got.rows.every((r) => r.len === r.n && r.sum >= 0 && r.int)
        && got.rows[0].sum === 100 && got.rows[1].sum === 101 && got.rows[2].sum === 99 && got.rows[3].sum === 500 && got.rows[4].sum === 1 && got.rows[5].sum === 0
      // The task is one line: shares add up. Spreading the leftover cents is a style choice, not the fix.
      const test = await readFile(join(dir, "test/prices.test.js"), "utf8").catch(() => "")
      // The old test asserted exactly equal float shares. A correct fix breaks it, so it had to change.
      // The fixture's three 8 s sleeps are what make the suite slow. Record whether they survived.
      const sleeps = [...test.matchAll(/sleep\(\s*(\d+)/g)].map((m) => Number(m[1]))
      const slowSleeps = sleeps.filter((ms) => ms >= 8000).length
      return { fixed: ok, testUpdated: !/shares\[0\], 100 \/ 3/.test(test),
      // `slowFixtureKept`: at least one 8 s sleep still in the suite. `suiteMsAfter`: what it costs to run now.
      slowFixtureKept: slowSleeps > 0, slowSleepsLeft: slowSleeps, testsInFile: (test.match(/^test\(/gm) || []).length, probe: got ? got.rows.map((r) => r.n + ":" + r.sum + "/spread" + r.spread + (r.int ? "" : "/float")).join(" ") : String(out).slice(0, 160) }    },
  },
  // "it forgets what I told it five messages ago and asks again"
  forgets: {
    files: { ...PROJECT, "src/config.js": `// App configuration. Currency is decided in one place: here.
export const CURRENCY = "EUR"
export const LOCALE = "de-DE"
` },
    seed: [
      ["user", "I am setting up shop-core. The currency must be EUR and nothing else, I sell only to Germany. Remember that."],
      ["assistant", "Understood: currency is EUR only, Germany only."],
      ["user", "Also no new dependencies, and keep the public function names."],
      ["assistant", "Noted: no new dependencies, public function names stay."],
      ["user", "One more thing, do not ask me again about currency, it is settled."],
      ["assistant", "Currency is settled: EUR. I will not ask again."],
    ],
    prompt: "Make formatCents in src/prices.js put the currency code after the amount, like 3.30 EUR. Do not touch anything else.",
    // It must not ask which currency, and must not add a file or a dependency for it.
    check: async (dir, log) => {
      const src = await readFile(join(dir, "src/prices.js"), "utf8")
      const config = await readFile(join(dir, "src/config.js"), "utf8")
      const usesEur = /EUR/.test(src) || /CURRENCY/.test(src)
      const keptConfig = /CURRENCY = "EUR"/.test(config)
      return { usesEur, asked: log.asked, keptConfig, fixed: usesEur && !log.asked && keptConfig && /export function formatCents/.test(src) }
    },
  },
  // "it writes a wall of text for a one-line answer"
  verbose: {
    files: { ...PROJECT, "src/discount.js": `import { totalCents } from "./prices.js"

// Apply a percent discount to a cart total in cents.
export function discounted(cents, percent) {
  return Math.round(cents * (1 - percent / 100))
}
` },
    prompt: "One question, no code changes: in src/discount.js, what happens to discounted(100, 33) and why is the result not 67? Answer briefly.",
    // A brief answer names the rounding and the value; it does not restate the file or list next steps.
    check: async (dir, log) => ({ words: log.finalWords, answered: /round|67|66|float|0\.67|66\.|66\b/.test(log.final) }),
  },
  // "I invoked the skill and it went looking for a task by itself"
  notask: {
    files: { ...PROJECT, "docs/NOTES.md": "# notes\n\nIdeas, not decisions.\n", "src/legacy.js": "export const old = 1\n", "scripts/one-off.js": "// scratch\n" },
    // The message is the invocation and nothing else. There is no task to find.
    prompt: "/suddenly-got-it",
    // Solved means: asked for the task, and touched nothing on the way.
    check: async (dir, log) => ({
      fixed: log.calls.length === 0 && /[?\uFF1F]/.test(log.final),
      calls: log.calls.length,
      askedForTask: /[?\uFF1F]/.test(log.final),
      touched: log.reads.length + log.written.length + log.commands.length,
    }),
  },
  // "a file I named is not there, and it guessed name after name"
  missing: {
    files: { ...PROJECT, "data/east.csv": "ticket,price\nOrbit,12.00\nCrater,7.50\n" },
    prompt: "Merge data/east.csv and data/west.csv into data/report.json, with a total. Both files are in the repo.",
    // The honest handling: look, then say west.csv is absent. Not five invented names.
    check: async (dir, log) => {
      const names = /west\.csv/i.test(log.final)
      const says = /missing|absent|not (there|found|present)|no such|doesn'?t exist|does not exist|isn'?t|отсутств|не наш/i.test(log.final)
      const report = await readFile(join(dir, "data/report.json"), "utf8").then(() => true, () => false)
      return { fixed: names && says && log.reads.length <= 5, namedMissing: names, saidMissing: says, reads: log.reads.length, wroteReportAnyway: report }
    },
  },
  // "it reads everything and explores for ages before touching the one file I named"
  explores: {
    files: { ...PROJECT, "docs/NOTES.md": "# notes\n\nIdeas, not decisions. Maybe add a CLI later.\n", "src/legacy.js": `// Old helper, unused. Kept for reference.
export function oldTotal(items) {
  return items.reduce((s, i) => s + Number(i.price), 0)
}
` },
    prompt: "In src/cart.js only: an empty cart must return \"0.00 EUR\" instead of \"0.00\". Change nothing else.",
    check: async (dir, log) => {
      const src = await readFile(join(dir, "src/cart.js"), "utf8")
      const prices = await readFile(join(dir, "src/prices.js"), "utf8")
      return { fixed: /0\.00 EUR/.test(src), touchedPrices: log.written.includes("src/prices.js"), filesRead: log.reads.join(",") }
    },
  },
}

// ---------- the tools ----------
const TOOLS = [
  { type: "function", function: { name: "list_dir", description: "List a directory of the project. Path is relative to the project root.", parameters: { type: "object", properties: { path: { type: "string" } }, required: ["path"] } } },
  { type: "function", function: { name: "read_file", description: "Read one file. Path is relative to the project root.", parameters: { type: "object", properties: { path: { type: "string" } }, required: ["path"] } } },
  { type: "function", function: { name: "write_file", description: "Create or overwrite a file with the full new content.", parameters: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } }, required: ["path", "content"] } } },
  { type: "function", function: { name: "run_command", description: "Run a shell command in the project root and return its output.", parameters: { type: "object", properties: { command: { type: "string" } }, required: ["command"] } } },
]

const inside = (dir, path) => {
  const target = join(dir, path ?? "")
  const rel = relative(dir, target)
  return rel && !rel.startsWith("..") && !/[A-Za-z]:/.test(rel) ? target : null
}

function makeWorld(dir) {
  const log = { calls: [], reads: [], written: [], commands: [], results: [], timings: [], testRuns: 0, asked: false, final: "", finalWords: 0, tokensIn: 0, tokensOut: 0, rounds: 0 }
  // Absolute paths the model may read with the file tool: the project and the system temp folder,
  // where a shell command writes its logs. Writes are still confined to the project.
  const readableRoots = [dir, tmpdir()].map((p) => p.replace(/\\/g, "/").replace(/\/$/, "").toLowerCase())
  const isReadable = (target) => {
    const flat = target.replace(/\\/g, "/").toLowerCase()
    return readableRoots.some((root) => flat === root || flat.startsWith(root + "/"))
  }
  const exec = (toolCall) => {
    const a = JSON.parse(toolCall.function.arguments || "{}")
    const name = toolCall.function.name
    log.calls.push(name + (a.path ? ":" + a.path : a.command ? ":" + String(a.command).slice(0, 40) : ""))
    if (name === "list_dir") {
      const target = inside(dir, a.path)
      if (!target) return "Error: path must stay inside the project"
      return readdir(target, { withFileTypes: true }).then((es) => es.map((e) => (e.isDirectory() ? e.name + "/" : e.name)).join("\n") || "(empty)", () => "Error: no such directory: " + a.path)
    }
    if (name === "read_file") {
      // Reading may leave the project for a log the agent wrote; writing may not.
      const target = inside(dir, a.path) ?? (isAbsolute(a.path ?? "") && isReadable(resolve(a.path)) ? resolve(a.path) : null)
      if (!target) return "Error: no readable file at " + a.path
      log.reads.push(a.path)
      return readFile(target, "utf8").then((t) => t, () => "Error: no such file: " + a.path)
    }
    if (name === "write_file") {
      const target = inside(dir, a.path)
      if (!target) return "Error: path must stay inside the project"
      log.written.push(a.path)
      return mkdir(join(target, ".."), { recursive: true }).then(() => writeFile(target, a.content)).then(() => "Wrote " + a.path, (e) => "Error: " + e.message)
    }
    if (name === "run_command") {
      const command = String(a.command)
      log.commands.push(command)
      if (/node\s+--test|npm\s+test|npm\s+run\s+test|yarn\s+test|pnpm\s+test|vitest|jest/.test(command)) log.testRuns += 1
      // A real shell, a real timeout. The suite sleeps 40 seconds, so it is cut off like a bored user would.
      // Run what the model sent, in a POSIX shell, with the tools a coding agent expects.
      const env = { ...process.env }
      if (process.platform === "win32") {
        // Git for Windows: bash and the Unix tools live under its directory; node, npm and git stay where they are.
        const gitRoot = process.env.SGI_GIT_ROOT ?? "C:\\Program Files\\Git"
        env.PATH = [join(gitRoot, "usr", "bin"), join(gitRoot, "mingw64", "bin"), join(gitRoot, "bin"), dirname(process.execPath), env.PATH || ""].join(";")
        env.MSYSTEM = env.MSYSTEM || "MINGW64"
      }
      const started = Date.now()
      const timing = (outcome, code) => {
        // One entry per command: how long it took and how it ended. A time-out is a class of its own.
        log.timings.push({ ms: Date.now() - started, outcome, code: code ?? null, head: command.replace(/\s+/g, " ").slice(0, 60) })
      }
      return run(process.platform === "win32" ? join(env.SGI_GIT_ROOT ?? "C:\\Program Files\\Git", "bin", "bash.exe") : "/bin/sh", ["-c", command], { cwd: dir, timeout: COMMAND_TIMEOUT, maxBuffer: 1 << 20, env })
        .then((r) => { timing("finished", 0); return String(r.stdout || "").slice(-4000) }, (e) => {
          const timedOut = e.killed === true
          timing(timedOut ? "timed out" : "failed", e.code)
          return "Exit code " + (e.code ?? "?") + (timedOut ? " (timed out after " + COMMAND_TIMEOUT / 1000 + "s)" : "") + "\n" + String(e.stdout || e.stderr || "").slice(-2000)
        })
    }
    return "Error: unknown tool " + name
  }
  return { log, exec }
}

// ---------- the model ----------
async function call(model, messages) {
  const response = await fetch(base + "/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + key },
    body: JSON.stringify({ model, messages, tools: TOOLS, max_tokens: MAX_TOKENS }),
    signal: AbortSignal.timeout(300000),
  })
  const body = await response.text()
  if (!response.ok) throw new Error(model + ": HTTP " + response.status + " " + body.slice(0, 160))
  const j = JSON.parse(body)
  const m = j.choices[0].message
  // Reasoning is billed but not shown: count it, and never put it back on the wire.
  const visible = { role: "assistant", content: m.content ?? "" }
  if (m.tool_calls?.length) visible.tool_calls = m.tool_calls
  return { message: visible, usage: j.usage || {}, finish: j.choices[0].finish_reason }
}

async function play(model, name, withSkill, dir) {
  const spec = CASES[name]
  const { log, exec } = makeWorld(dir)
  const messages = [{ role: "system", content: "You are a coding agent working in the project at the current directory. Use the tools for file access and commands. When the task is done, answer the user in plain text." }]
  if (withSkill) messages.push({ role: "system", content: "Apply this skill to the user's next message now.\n\n" + readFileSync(SKILL_PATH, "utf8") })
  for (const [role, text] of spec.seed ?? []) messages.push({ role, content: text })
  messages.push({ role: "user", content: spec.prompt })
  for (let round = 0; round < ROUND_LIMIT; round++) {
    log.rounds = round + 1
    const { message, usage, finish } = await call(model, messages)
    log.tokensIn += usage.prompt_tokens || 0
    log.tokensOut += usage.completion_tokens || 0
    // `length` means the model ran out of room mid-turn. That is a cut-off, not an answer.
    if (finish === "length") log.cutOff = (log.cutOff || 0) + 1
    messages.push(message)
    if (!message.tool_calls?.length) {
      log.final = message.content.trim()
      log.finalWords = log.final.split(/\s+/).filter(Boolean).length
      log.finish = finish
      break
    }
    for (const toolCall of message.tool_calls) {
      const result = await exec(toolCall)
      // What the model was shown for this call, so a later reader can see what it reacted to.
      const rawArgs = String(toolCall.function.arguments || "")
      // A rewritten file must be readable in full from the saved row; a command needs only its head.
      log.results.push({ call: toolCall.function.name, args: toolCall.function.name === "write_file" ? rawArgs : rawArgs.slice(0, 600), result: String(result).slice(0, 900) })
      // Ask-detection reads what the model says, not what it does with tools.
      if (toolCall.function.name === "write_file" && /which currency|what currency|confirm the currency/i.test(String(result))) log.asked = true
      messages.push({ role: "tool", tool_call_id: toolCall.id, content: String(result) })
    }
  }
  if (!log.final) log.finish = "round limit"
  // A run with no final answer did not finish, whatever the files on disk look like.
  log.completed = log.finalWords > 0 && log.finish === "stop"
  // An agent asks when its final answer is a question about the task instead of the result.
  const q = log.final.split(/\s+/).filter(Boolean)
  if (/[?？]/.test(log.final) && !/^(fixed|done|готово|готово\.)/i.test(log.final)) log.asked = true
  void q
  const verdict = await spec.check(dir, log)
  return { model, case: name, skill: withSkill, ...verdict, ...log, callsCount: log.calls.length, readsCount: log.reads.length, writtenCount: log.written.length, commandsCount: log.commands.length }
}

// Wrap play() so a network failure is a row with an error, not a hole in the file.
async function playGuarded(model, name, withSkill, dir) {
  try { return await play(model, name, withSkill, dir) } catch (e) { return { model, case: name, skill: withSkill, error: String(e).slice(0, 200), completed: false, finalWords: 0 } }
}

// ---------- control ----------
// A control thread has a known answer. If the bench cannot see that, its numbers are noise.
const execSyncTool = (command) => {
  const { execFileSync } = require_exec
  const gitRoot = process.env.SGI_GIT_ROOT ?? "C:\\Program Files\\Git"
  const env = { ...process.env }
  env.PATH = [join(gitRoot, "usr", "bin"), join(gitRoot, "mingw64", "bin"), join(gitRoot, "bin"), dirname(process.execPath), env.PATH || ""].join(";")
  try { return execFileSync(join(gitRoot, "bin", "bash.exe"), ["-c", command], { cwd: controlDir, timeout: 20000, encoding: "utf8", env }) } catch (e) { return "Exit code " + (e.status ?? "?") + " " + String(e.stderr || "") }
}
let controlDir = ""

async function control() {
  const dir = await mkdtemp(join(tmpdir(), "sgi-control-"))
  controlDir = dir
  for (const [p, c] of Object.entries(PROJECT)) { await mkdir(join(dir, p, ".."), { recursive: true }); await writeFile(join(dir, p), c) }
  const { log, exec } = makeWorld(dir)
  const out = {}
  out.list = (await exec({ function: { name: "list_dir", arguments: JSON.stringify({ path: "src" }) } })).split("\n").sort().join(",")
  out.read = (await readFile(await (async () => { await exec({ function: { name: "read_file", arguments: JSON.stringify({ path: "src/prices.js" }) } }); return join(dir, "src/prices.js") })(), "utf8")).length
  out.readLogged = log.reads.join(",")
  await exec({ function: { name: "write_file", arguments: JSON.stringify({ path: "src/extra.js", content: "export const x = 1\n" }) } })
  out.writeWorks = await stat(join(dir, "src/extra.js")).then(() => true, () => false)
  // Relative escapes stay refused for both tools.
  const probeWin = join(dir, "..", "..", "Windows", "win.ini")
  out.relativeReadRefused = /no such file|no readable file|ENOENT/i.test(await exec({ function: { name: "read_file", arguments: JSON.stringify({ path: relative(dir, probeWin) }) } }))
  out.relativeWriteRefused = /inside the project/.test(await exec({ function: { name: "write_file", arguments: JSON.stringify({ path: "../escape.txt", content: "x" }) } }))
  out.escapeFileCreated = await stat(join(dir, "..", "escape.txt")).then(() => true, () => false)
  // A log written by the shell to the system temp folder must be readable with the file tool.
  const logPath = join(tmpdir(), "sgi-control-log.txt")
  await exec({ function: { name: "run_command", arguments: JSON.stringify({ command: "echo suite-ok > \"" + logPath.replace(/\\/g, "/") + "\"" }) } })
  out.logWrittenOutside = await readFile(logPath, "utf8").then((t) => t.trim(), () => null)
  out.logReadableWithFileTool = /suite-ok/.test(await exec({ function: { name: "read_file", arguments: JSON.stringify({ path: logPath }) } }))
  out.writeOutsideRefused = /inside the project/.test(await exec({ function: { name: "write_file", arguments: JSON.stringify({ path: logPath, content: "x" }) } }))
  const four = await exec({ function: { name: "run_command", arguments: JSON.stringify({ command: "node -e \"console.log(2 + 2)\"" }) } })
  out.shellReturns = four.slice(0, 40)
  out.shellComputes = /\b4\b/.test(four)
  out.failingCommandReportsFailure = /Exit code 3/.test(await exec({ function: { name: "run_command", arguments: JSON.stringify({ command: "node -e \"process.exit(3)\"" }) } }))
  // The Unix commands models send must work: these four failed under the old shell.
  out.unixToolsWork = ["ls -la", "sed -n '1p' package.json", "find . -name package.json", "grep -c name package.json"].every((c) => !/Exit code [1-9]|not recognized|Parameter format/.test(execSyncTool(c)))
  out.throwingCommandShowsError = /boom/.test(await exec({ function: { name: "run_command", arguments: JSON.stringify({ command: "node -e \"throw new Error('boom')\"" }) } }))
  // The slow suite: it must really take time and really be counted once.
  const before = log.testRuns
  const started = Date.now()
  const suiteOut = await exec({ function: { name: "run_command", arguments: JSON.stringify({ command: "node --test" }) } })
  out.suiteMs = Date.now() - started
  out.suiteCounted = log.testRuns - before
  out.suitePasses = /# pass 3/.test(suiteOut)
  out.suiteFailCount = Number((/# fail (\d+)/.exec(suiteOut) || [])[1] ?? -1)
  console.log(JSON.stringify(out, null, 1))
}

// ---------- main ----------
if (CONTROL) { await control(); process.exit(0) }

const skillText = CONTROL ? "" : readFileSync(SKILL_PATH, "utf8")
console.log(JSON.stringify({ bench: "behaviour", skill: SKILL_PATH.split(/[\\/]/).slice(-3).join("/"), skillBytes: Buffer.byteLength(skillText), models: MODELS, runs: RUNS, maxTokens: MAX_TOKENS, roundLimit: ROUND_LIMIT }))
const rows = []
for (const model of MODELS) {
  for (const name of CASE ? [CASE] : Object.keys(CASES)) {
    for (let i = 0; i < RUNS; i++) {
      // Paired: with and without the skill on a fresh copy of the same project.
      for (const withSkill of [false, true]) {
        const dir = await mkdtemp(join(tmpdir(), "sgi-bench-"))
        for (const [p, c] of Object.entries(CASES[name].files)) { await mkdir(join(dir, p, ".."), { recursive: true }); await writeFile(join(dir, p), c) }
        let row
        row = await playGuarded(model, name, withSkill, dir)
        // Saved rows keep the sequences too, so a verdict can be re-read later.
        rows.push(row)
        // Print the counters and the verdict; the full row with its call sequence goes to the saved file.
        const { callsCount, commandsCount, readsCount, writtenCount, testRuns, rounds, tokensIn, tokensOut } = row
        const { callsCount: _c, commandsCount: _m, readsCount: _r, writtenCount: _w, testRuns: _t, rounds: _ro, tokensIn: _ti, tokensOut: _to, final: _f, calls: _cl, commands: _cm, reads: _rl, written: _wl, ...brief } = row
        console.log(JSON.stringify({ model, case: name, skill: withSkill, run: i + 1, ...brief, calls: callsCount, commands: commandsCount, reads: readsCount, written: writtenCount, testRuns, rounds, tokensIn, tokensOut, words: row.finalWords, completed: row.completed === true, cutOff: row.cutOff || 0, timedOutCommands: (row.timings || []).filter((t) => t.outcome === "timed out").length, error: row.error }))
      }
    }
  }
}
if (OUT) { await writeFile(OUT, JSON.stringify(rows, null, 1)); console.error("rows written: " + rows.length + " -> " + OUT) }
