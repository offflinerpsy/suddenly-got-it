// Prepare bench rows for the public repository: replace machine-specific paths and thread ids
// with placeholders, keep everything else byte for byte. Run before committing results:
//   node bench/publish.mjs            # rewrites bench/results/*.jsonl in place
//   node bench/publish.mjs --check    # exits 1 if a row still carries a private path
import { readFile, writeFile, readdir } from "node:fs/promises"
import { homedir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const HERE = dirname(fileURLToPath(import.meta.url))
const CHECK = process.argv.includes("--check")
const dir = join(HERE, "results")

const rules = [
  [new RegExp(homedir().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "/\\.bb/plugins/environment-personal-workspace/host-data/workspaces/thr_[a-z0-9]+/suddenly-got-it/bench/\\.work", "g"), "<bench>"],
  [new RegExp(homedir().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "/\\.bb/plugins/environment-personal-workspace/host-data/workspaces/thr_[a-z0-9]+/suddenly-got-it", "g"), "<repo>"],
  [new RegExp(homedir().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), "~"],
  [/\bthr_[a-z0-9]{8,12}\b/g, "<thread>"],
  [/\b01a[0-9a-f]{5}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, "<session>"],
]

let changed = 0
for (const file of await readdir(dir)) {
  if (!file.endsWith(".jsonl")) continue
  const path = join(dir, file)
  const before = await readFile(path, "utf8")
  let after = before
  for (const [re, replacement] of rules) after = after.replace(re, replacement)
  if (after !== before) {
    changed++
    if (CHECK) { console.error(`${file}: ${changed} file(s) still carry private paths`); process.exitCode = 1 }
    else { await writeFile(path, after); console.log(`scrubbed ${file}`) }
  }
}
if (!CHECK) console.log(`${changed} file(s) rewritten`)
