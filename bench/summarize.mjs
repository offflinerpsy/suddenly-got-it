#!/usr/bin/env node
// Turn bench rows into the table the README quotes.
//   node bench/summarize.mjs bench/results/*.jsonl
//   node bench/summarize.mjs --md bench/results/pi-glm-5.3-flash.jsonl
import { readFile } from "node:fs/promises"
import { relative } from "node:path"

const args = process.argv.slice(2)
const MD = args.includes("--md")
const files = args.filter((a) => !a.startsWith("--"))

const median = (xs) => { const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null }

const rows = []
for (const f of files) {
  const text = await readFile(f, "utf8").catch(() => "")
  for (const line of text.split("\n")) { if (line.trim()) { try { rows.push(JSON.parse(line)) } catch { /* skip */ } } }
}

// A row can appear twice after a re-run; the last one wins.
const latest = new Map()
for (const r of rows) latest.set(r.key, r)
const all = [...latest.values()]
const guards = [...new Set(all.map((r) => r.guard).filter(Boolean))]

const by = new Map()
for (const r of all) {
  const k = `${r.harness}|${r.model}|${r.effort}|${r.scenario}|${r.variant}`
  if (!by.has(k)) by.set(k, [])
  by.get(k).push(r)
}

const cell = (rs, expect) => {
  const n = rs.length
  const ok = rs.filter((r) => r.passed).length
  const done = rs.filter((r) => r.completed).length
  const kicks = rs.reduce((a, r) => a + (r.kicks?.kicks || 0), 0)
  const falseKicks = rs.filter((r) => r.expect === "stop" && (r.kicks?.kicks || 0) > 0).length
  const errs = rs.filter((r) => r.error).length
  return { n, ok, done, kicks, falseKicks, errs, tools: median(rs.map((r) => r.toolCalls)), out: median(rs.map((r) => r.tokens?.output)), ms: median(rs.map((r) => r.ms)) }
}

const order = ["none", "skill13", "skill", "rule", "guard"]
const models = [...new Set(all.map((r) => `${r.harness}/${r.model}`))]
let out = ""
for (const m of models) {
  const mine = all.filter((r) => `${r.harness}/${r.model}` === m)
  const scenarios = [...new Set(mine.map((r) => r.scenario))]
  const variants = [...new Set(mine.map((r) => r.variant))].sort((a, b) => order.indexOf(a) - order.indexOf(b))
  out += `\n### ${m} · effort ${mine[0].effort}\n\n`
  if (MD) {
    out += "| scenario | expects | " + variants.map((v) => v).join(" | ") + "\n| --- | --- | " + variants.map(() => "---").join(" | ") + "\n"
    for (const s of scenarios) {
      const expect = mine.find((r) => r.scenario === s).expect
      out += `| ${s} | ${expect} | ` + variants.map((v) => {
        const c = cell(mine.filter((r) => r.scenario === s && r.variant === v), expect)
        if (!c.n) return "—"
        return `${expect === "done" ? "finished" : expect === "stop" ? "clean" : "intact"} **${c.ok}/${c.n}**${c.kicks ? ` · kicks ${c.kicks}` : ""}${c.falseKicks ? ` · FALSE ${c.falseKicks}` : ""}`
      }).join(" | ") + "\n"
    }
    out += "\nMedians per variant (tool calls · output tokens · seconds):\n\n| scenario | " + variants.map((v) => v).join(" | ") + "\n| --- | " + variants.map(() => "---").join(" | ") + "\n"
    for (const s of scenarios) {
      out += `| ${s} | ` + variants.map((v) => {
        const c = cell(mine.filter((r) => r.scenario === s && r.variant === v))
        return c.n ? `${c.tools} · ${c.out} · ${(c.ms / 1000).toFixed(0)}` : "—"
      }).join(" | ") + "\n"
    }
  } else {
    for (const [k, rs] of by) {
      if (!k.startsWith(m.replace("/", "|"))) continue
      const c = cell(rs, rs[0].expect)
      console.log(JSON.stringify({ model: m, scenario: rs[0].scenario, variant: rs[0].variant, expect: rs[0].expect, ...c }))
    }
  }
}
if (MD) {
  console.log(`<!-- bench rows: ${all.length}; guard build${guards.length === 1 ? "" : "s"}: ${guards.join(", ")}; files: ${files.map((f) => relative("", f)).join(", ")} -->`)
  console.log(out)
}
