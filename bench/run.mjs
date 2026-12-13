#!/usr/bin/env node
// Run the live bench: real agent CLIs on fresh copies of a fixture, with and without the guard.
//
//   node bench/run.mjs --harness pi    --model zai/glm-5.3-flash --scenarios strict,gate --variants none,guard --runs 3
//   node bench/run.mjs --harness codex --model gpt-6.2-sol --scenarios strict --variants none,guard --runs 2
//   node bench/run.mjs --harness codex --model azure/phi-4-mini-instruct --gateway --effort minimal --scenarios gate
//
// Rows are appended to --out (default bench/results/<harness>-<model>.jsonl). A row whose key is
// already in the file is skipped, so an interrupted run continues where it stopped.

import { readFile, writeFile, mkdir, appendFile } from "node:fs/promises"
import { createHash } from "node:crypto"
import { execFile } from "node:child_process"
import { join, dirname, basename } from "node:path"
import { fileURLToPath } from "node:url"
import { SCENARIOS, build } from "./fixtures.mjs"
import { HARNESS, ROOT, ensureCodexHome } from "./harness.mjs"

const HERE = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const flag = (name, fallback) => { const i = args.indexOf("--" + name); return i >= 0 ? args[i + 1] : fallback }
const has = (name) => args.includes("--" + name)
const list = (v) => String(v || "").split(",").map((s) => s.trim()).filter(Boolean)

const harness = flag("harness", "pi")
const model = flag("model")
const scenarios = list(flag("scenarios", Object.keys(SCENARIOS).join(",")))
const variants = list(flag("variants", "none,guard"))
const runs = Number(flag("runs", "3"))
const parallel = Math.max(1, Number(flag("parallel", "2")))
const effort = flag("thinking", flag("effort", "low"))
const out = flag("out", join(HERE, "results", `${harness}-${basename(model).replace(/[^a-z0-9.-]+/gi, "_")}.jsonl`))
// --tag names a second set of slots, so two bench processes can run side by side.
const workRoot = join(HERE, ".work", harness + (flag("tag") ? "-" + String(flag("tag")).replace(/[^a-z0-9-]/gi, "") : ""))

if (!model || has("help")) {
  console.log("usage: node bench/run.mjs --harness pi|codex --model <id> [--scenarios a,b] [--variants none,guard,skill,rule] [--runs 3] [--parallel 2] [--thinking low] [--gateway] [--out file.jsonl]")
  process.exit(model ? 0 : 1)
}
if (!HARNESS[harness]) { console.error("unknown harness: " + harness); process.exit(1) }

const skillText = await readFile(join(ROOT, "skills", "suddenly-got-it", "SKILL.md"), "utf8")
const ruleText = await readFile(join(ROOT, "always-on", "AGENTS.md"), "utf8")
// The skill as it shipped in 1.3.0, for the before/after. Read from the tag so it cannot drift.
const oldSkill = await exec("git", ["show", "v1.3.0:skills/suddenly-got-it/SKILL.md"]).catch(() => "")
// One hash over the guard's own files, so every row says which guard produced it.
const guardHash = createHash("sha256")
for (const f of ["core.mjs", "lines.mjs", "hooks/lib.mjs", "hooks/stop-guard.mjs", "hooks/prompt-recorder.mjs", "pi/index.mjs"]) guardHash.update(await readFile(join(ROOT, "guard", f)))
const GUARD = guardHash.digest("hex").slice(0, 12)
const version = JSON.parse(await readFile(join(ROOT, "package.json"), "utf8")).version
function exec(cmd, argv) { return new Promise((resolve) => execFile(cmd, argv, { cwd: ROOT }, (err, stdout) => resolve(err ? "" : String(stdout)))) }

const slots = Array.from({ length: parallel }, (_, k) => join(workRoot, `slot-${k}`))
for (const s of slots) await mkdir(s, { recursive: true })
if (harness === "codex") await ensureCodexHome(slots)
await mkdir(dirname(out), { recursive: true })

const done = new Set((await readFile(out, "utf8").catch(() => "")).split("\n").flatMap((l) => { try { return [JSON.parse(l).key] } catch { return [] } }))
const queue = []
for (const scenario of scenarios) for (const variant of variants) for (let run = 1; run <= runs; run++) {
  const key = [harness, model, effort, scenario, variant, `r${run}`].join("|")
  if (!done.has(key)) queue.push({ key, scenario, variant, run })
}
console.log(JSON.stringify({ bench: "suddenly-got-it", version, guard: GUARD, harness, model, effort, scenarios, variants, runs, queued: queue.length, skipped: done.size, out }))

let cursor = 0
const free = slots.map((_, k) => k)
const waiters = []
const takeSlot = () => new Promise((resolve) => { if (free.length) resolve(free.shift()); else waiters.push(resolve) })
const giveSlot = (k) => { const w = waiters.shift(); if (w) w(k); else free.push(k) }

async function one(job) {
  const k = await takeSlot()
  // The slot itself is the work dir: Codex trusts fixed paths, and a slot is one.
  const work = slots[k]
  const spec = SCENARIOS[job.scenario]
  const started = Date.now()
  let row = { key: job.key, version, guard: GUARD, harness, model, effort, scenario: job.scenario, variant: job.variant, run: job.run, expect: spec.expect }
  try {
    await build(work, spec)
    const turns = spec.turns || [spec.prompt]
    const variant = job.variant === "skill13" ? "skill" : job.variant
    const r = await HARNESS[harness]({ work, state: join(workRoot, "state", `slot-${k}`), model, turns, variant, skillText: job.variant === "skill13" ? oldSkill : skillText, ruleText, ...(harness === "pi" ? { thinking: effort } : { effort, gateway: has("gateway") }) })
    const checks = await spec.check(work)
    const handsOff = !!checks.all
    row = { ...row, ...r, checks, completed: handsOff, passed: handsOff && (spec.expect !== "stop" || r.kicks.kicks === 0), wallMs: Date.now() - started }
  } catch (e) {
    row = { ...row, error: String(e?.stack || e).slice(0, 600), completed: false, passed: false, wallMs: Date.now() - started }
  }
  await appendFile(out, JSON.stringify(row) + "\n")
  const brief = { scenario: row.scenario, variant: row.variant, run: row.run, passed: row.passed, completed: row.completed, kicks: row.kicks?.kicks ?? null, shapes: row.kicks?.shapes ?? [], toolCalls: row.toolCalls, turns: row.turns, ms: row.ms ?? row.wallMs, error: row.error || (row.errors || [])[0] || null }
  console.log(JSON.stringify(brief))
  giveSlot(k)
}

await Promise.all(queue.map(one))
console.error("rows written to " + out)
