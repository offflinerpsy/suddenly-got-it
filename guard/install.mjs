#!/usr/bin/env node
// Suddenly Got It · installer.
//
//   npx github:offflinerpsy/suddenly-got-it                 install for every agent found on this machine
//   npx github:offflinerpsy/suddenly-got-it --codex         one agent at a time: --codex --claude --pi --agents-md
//   npx github:offflinerpsy/suddenly-got-it --project       write into the project in the current directory, not the home directory
//   npx github:offflinerpsy/suddenly-got-it --uninstall     take everything back out
//   npx github:offflinerpsy/suddenly-got-it --dry-run       print what would change and change nothing
//
// What it does, per agent:
//   codex      copies the guard to ~/.suddenly-got-it/guard and adds two hooks to hooks.json
//              (~/.codex, or .codex/ in the project). Codex then asks you to trust them once: /hooks
//   claude     the same two hooks in settings.json. The plugin is the easier route and does this for you:
//              /plugin marketplace add offflinerpsy/suddenly-got-it
//              /plugin install suddenly-got-it@suddenly-got-it
//   pi         pi install git:github.com/offflinerpsy/suddenly-got-it (the extension and both skills)
//   agents-md  adds the standing rule to AGENTS.md between two markers
//
// Nothing runs here that a person could not undo by hand: every file is backed up before the first
// change, and --uninstall removes exactly the lines this installer added.

import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { spawnSync } from "node:child_process"

const HERE = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const has = (name) => args.includes("--" + name)
const DRY = has("dry-run")
const OUT = has("uninstall")
const PROJECT = has("project")
const HOME = process.env.SGI_HOME || homedir()
const CWD = process.cwd()
const SOURCE = `git:github.com/offflinerpsy/suddenly-got-it`
const MARK = "suddenly-got-it"
const TARGETS = ["codex", "claude", "pi", "agents-md"]
const picked = TARGETS.filter((t) => has(t))
const targets = picked.length ? picked : TARGETS
const slug = (s) => s.replace(/\\/g, "/")

const log = (s) => console.log((DRY ? "would " : "") + s)
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"))

// ---------- the guard's own copy ----------

const GUARD_FILES = ["core.mjs", "lines.mjs", "hooks/lib.mjs", "hooks/stop-guard.mjs", "hooks/prompt-recorder.mjs", "pi/index.mjs"]
const guardHome = join(HOME, ".suddenly-got-it")
const guardCopy = join(guardHome, "guard")
const hook = (name) => `node "${slug(join(guardCopy, "hooks", name))}"`

function copyGuard() {
  if (DRY) return log(`copy the guard to ${guardCopy}`)
  for (const f of GUARD_FILES) {
    mkdirSync(dirname(join(guardCopy, f)), { recursive: true })
    copyFileSync(join(HERE, f), join(guardCopy, f))
  }
  writeFileSync(join(guardHome, "VERSION"), pkg.version + "\n")
}

// ---------- JSON settings, merged, with one backup ----------

const ours = (h) => typeof h?.command === "string" && h.command.includes(`${MARK}/guard/hooks/`)

function mergeHooks(file, events) {
  const had = existsSync(file)
  let json = {}
  if (had) {
    try { json = JSON.parse(readFileSync(file, "utf8")) } catch (e) { console.error(`${file} is not valid JSON (${e.message}); merge the hooks by hand.`); return false }
  }
  json.hooks = json.hooks && typeof json.hooks === "object" ? json.hooks : {}
  let changed = false
  for (const [event, name, timeout] of events) {
    const groups = Array.isArray(json.hooks[event]) ? json.hooks[event] : []
    const entry = { type: "command", command: hook(name), timeout }
    if (OUT) {
      const before = JSON.stringify(groups)
      const after = groups.map((g) => ({ ...g, hooks: (g.hooks || []).filter((h) => !ours(h)) })).filter((g) => (g.hooks || []).length)
      json.hooks[event] = after
      if (JSON.stringify(after) !== before) changed = true
    } else if (!groups.some((g) => (g.hooks || []).some(ours))) {
      groups.push({ hooks: [entry] })
      json.hooks[event] = groups
      changed = true
    }
  }
  // An uninstall leaves no empty groups or empty events behind.
  if (OUT) {
    for (const [event, groups] of Object.entries(json.hooks)) {
      json.hooks[event] = groups.filter((g) => (g.hooks || []).length)
      if (!json.hooks[event].length) delete json.hooks[event]
    }
    if (!Object.keys(json.hooks).length) delete json.hooks
  }
  if (!changed) { console.log(`${file}: nothing to ${OUT ? "remove" : "add"}`); return true }
  log(`${OUT ? "remove the guard from" : had ? "add the guard to" : "create"} ${file}`)
  if (DRY) return true
  if (had) copyFileSync(file, `${file}.${MARK}-backup-${new Date().toISOString().replace(/[:.]/g, "-")}`)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(json, null, 2) + "\n")
  return true
}

const EVENTS = [["UserPromptSubmit", "prompt-recorder.mjs", 5], ["Stop", "stop-guard.mjs", 10]]
const settingsFile = (agent) => join(PROJECT ? CWD : HOME, "." + agent, agent === "codex" ? "hooks.json" : "settings.json")
const SETTINGS = {
  codex: () => mergeHooks(settingsFile("codex"), EVENTS),
  claude: () => mergeHooks(settingsFile("claude"), EVENTS),
}
const stillWired = () => ["codex", "claude"].some((a) => existsSync(settingsFile(a)) && readFileSync(settingsFile(a), "utf8").includes(`${MARK}/guard/hooks/`))

// ---------- Pi ----------

function pi() {
  const source = `${SOURCE}${pkg.version ? `@v${pkg.version}` : ""}`
  if (OUT) return log(`run: pi remove ${source}`)
  const local = has("local") ? join(HERE, "..") : source
  log(`run: pi install${PROJECT ? " -l" : ""} ${local}`)
  if (DRY) return true
  const r = spawnSync("pi", ["install", ...(PROJECT ? ["-l"] : []), local], { stdio: "inherit" })
  if (r.status !== 0) console.log("pi is not on PATH or refused the install; run the command above by hand.")
  return r.status === 0
}

// ---------- the standing rule ----------

const START = `<!-- ${MARK}:start -->`
const END = `<!-- ${MARK}:end -->`

function agentsMd() {
  const file = join(CWD, has("claude-md") ? "CLAUDE.md" : "AGENTS.md")
  const lang = has("ru") ? "ru" : "en"
  const rule = readFileSync(new URL(`../always-on/AGENTS${lang === "ru" ? ".ru" : ""}.md`, import.meta.url), "utf8").trim()
  const current = existsSync(file) ? readFileSync(file, "utf8") : ""
  const block = `${START}\n${rule}\n${END}`
  const pattern = new RegExp(`${START.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^]*?${END.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`)
  let next
  if (OUT) next = current.replace(pattern, "").replace(/\n{3,}/g, "\n\n").trimEnd() + (current.trim() ? "\n" : "")
  else if (pattern.test(current)) next = current.replace(pattern, block)
  else next = (current.trimEnd() ? current.trimEnd() + "\n\n" : "") + block + "\n"
  if (next === current) { console.log(`${file}: nothing to ${OUT ? "remove" : "change"}`); return true }
  log(`${OUT ? "remove the standing rule from" : existsSync(file) ? "add the standing rule to" : "create"} ${file}`)
  if (DRY) return true
  if (existsSync(file) && !OUT) copyFileSync(file, `${file}.${MARK}-backup-${new Date().toISOString().replace(/[:.]/g, "-")}`)
  writeFileSync(file, next)
  return true
}

const RUN = { codex: SETTINGS.codex, claude: SETTINGS.claude, pi, "agents-md": agentsMd }

// ---------- main ----------

const done = []
for (const t of targets) {
  if (t === "pi" && OUT) { pi(); done.push("pi"); continue }
  if ((t === "codex" || t === "claude") && !OUT) copyGuard()
  if (RUN[t]()) done.push(t)
}
if (OUT && (done.includes("codex") || done.includes("claude")) && !stillWired() && existsSync(guardHome)) {
  log(`remove ${guardHome}`)
  if (!DRY) rmSync(guardHome, { recursive: true, force: true })
}
console.log(`\nSuddenly Got It ${pkg.version} · ${OUT ? "removed from" : DRY ? "checked for" : "installed for"}: ${done.join(", ") || "nothing"}`)
if (!OUT && done.includes("codex")) console.log("Codex asks once before it runs a new hook: open /hooks in Codex and trust the two Suddenly Got It hooks.")
if (!OUT && done.includes("claude") && !PROJECT) console.log("For Claude Code the plugin is simpler and updates itself: /plugin marketplace add offflinerpsy/suddenly-got-it, then /plugin install suddenly-got-it@suddenly-got-it")
if (!OUT && (done.includes("codex") || done.includes("claude") || done.includes("pi"))) console.log("Settings are environment variables: SGI_MAX_KICKS (default 4), SGI_EDITION=safe|original, SGI_LOG, SGI_OFF=1. Decisions are logged to ~/.suddenly-got-it/guard.log.")
