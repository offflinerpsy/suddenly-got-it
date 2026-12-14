import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import suddenlyGotIt, { lastTurn, CUSTOM_TYPE } from "../../guard/pi/index.mjs"
import { kickText, isKickText } from "../../guard/core.mjs"

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, "..", "..")
const INSTALL = join(ROOT, "guard", "install.mjs")
const GUARD = ["core.mjs", "lines.mjs", "hooks/lib.mjs", "hooks/stop-guard.mjs", "hooks/prompt-recorder.mjs", "pi/index.mjs"]

const sandbox = () => {
  const base = mkdtempSync(join(tmpdir(), "sgi-install-"))
  const home = join(base, "home")
  const proj = join(base, "proj")
  mkdirSync(home); mkdirSync(proj)
  return { base, home, proj, run: (...a) => spawnSync(process.execPath, [INSTALL, ...a], { cwd: proj, encoding: "utf8", env: { ...process.env, SGI_HOME: home, SGI_DATA: join(base, "data"), SGI_LOG: "0" } }) }
}

test("the installer adds the guard once, merges with what is there, and takes it back out", () => {
  const b = sandbox()
  const json = (p) => JSON.parse(readFileSync(p, "utf8"))

  // Dry run changes nothing.
  const dry = b.run("--codex", "--claude", "--agents-md", "--dry-run")
  assert.equal(dry.status, 0)
  assert.equal(existsSync(join(b.home, ".codex")), false)
  assert.equal(existsSync(join(b.proj, "AGENTS.md")), false)

  // Real run: guard copied, hooks wired, standing rule written.
  const first = b.run("--codex", "--claude", "--agents-md")
  assert.equal(first.status, 0, first.stderr)
  for (const f of GUARD) assert.ok(existsSync(join(b.home, ".suddenly-got-it", "guard", f)), f)
  const codex = json(join(b.home, ".codex", "hooks.json"))
  assert.deepEqual(Object.keys(codex.hooks).sort(), ["Stop", "UserPromptSubmit"])
  assert.match(codex.hooks.Stop[0].hooks[0].command, /\.suddenly-got-it\/guard\/hooks\/stop-guard\.mjs/)
  const claude = json(join(b.home, ".claude", "settings.json"))
  assert.equal(claude.hooks.Stop[0].hooks[0].timeout, 10)
  const rule = readFileSync(join(b.proj, "AGENTS.md"), "utf8")
  assert.match(rule, /<!-- suddenly-got-it:start -->[\s\S]*Finish what was asked in one go\.[\s\S]*<!-- suddenly-got-it:end -->/)

  // Second run is a no-op and makes no backup.
  const second = b.run("--codex", "--claude", "--agents-md")
  assert.equal((second.stdout.match(/nothing to (add|change)/g) || []).length, 3)
  assert.equal(readdirSync(join(b.home, ".codex")).length, 1)

  // Another hook in the same file survives, and its file is backed up before the change.
  mkdirSync(join(b.proj, ".claude"), { recursive: true })
  writeFileSync(join(b.proj, ".claude", "settings.json"), JSON.stringify({ permissions: { allow: ["Bash(npm test)"] }, hooks: { Stop: [{ matcher: "", hooks: [{ type: "command", "command": "echo other" }] }] } }))
  const proj = b.run("--claude", "--project")
  assert.equal(proj.status, 0, proj.stderr)
  const merged = json(join(b.proj, ".claude", "settings.json"))
  assert.equal(merged.permissions.allow[0], "Bash(npm test)")
  assert.equal(merged.hooks.Stop.length, 2)
  assert.ok(readdirSync(join(b.proj, ".claude")).some((f) => f.includes("backup")))

  // Uninstall removes only its own lines.
  const out = b.run("--claude", "--project", "--uninstall")
  assert.equal(out.status, 0, out.stderr)
  const restored = json(join(b.proj, ".claude", "settings.json"))
  assert.equal(restored.hooks.Stop.length, 1)
  assert.equal(restored.hooks.Stop[0].hooks[0].command, "echo other")
  assert.equal("UserPromptSubmit" in restored.hooks, false)
  b.run("--codex", "--claude", "--agents-md", "--uninstall")
  assert.equal(existsSync(join(b.home, ".codex", "hooks.json")), true) // the file stays, emptied of the guard
  assert.equal(existsSync(join(b.home, ".suddenly-got-it")), false)
  assert.equal(existsSync(join(b.proj, "AGENTS.md")), true)
  assert.doesNotMatch(readFileSync(join(b.proj, "AGENTS.md"), "utf8"), /suddenly-got-it/)
  rmSync(b.base, { recursive: true, force: true })
})

test("the installer refuses to guess on a broken settings file", () => {
  const b = sandbox()
  mkdirSync(join(b.home, ".codex"))
  writeFileSync(join(b.home, ".codex", "hooks.json"), "{ not json")
  const r = b.run("--codex")
  assert.equal(r.status, 0)
  assert.match(r.stdout + r.stderr, /not valid JSON/)
  assert.equal(readFileSync(join(b.home, ".codex", "hooks.json"), "utf8"), "{ not json")
  rmSync(b.base, { recursive: true, force: true })
})

// ---------- the Pi extension ----------

const fake = () => {
  const handlers = {}
  const commands = {}
  const sent = []
  const pi = { on: (ev, h) => { handlers[ev] = h }, registerCommand: (name, def) => { commands[name] = def }, sendUserMessage: (t) => sent.push(t) }
  suddenlyGotIt(pi)
  return { handlers, commands, sent }
}
const user = (text) => ({ role: "user", content: [{ type: "text", text }] })
const assistant = (text) => ({ role: "assistant", content: [{ type: "text", text }] })
const custom = (text) => ({ role: "custom", customType: CUSTOM_TYPE, content: [{ type: "text", text }] })
const toolResult = () => ({ role: "toolResult", content: [{ type: "text", text: "ok" }] })

test("the Pi extension reads the projected context and skips its own kicks", () => {
  const turn = lastTurn([user("Plan only."), assistant("A plan."), user("Do it all now, do not ask."), assistant("Working."), toolResult(), custom(kickText("offer")), assistant("Shall I proceed?")])
  assert.equal(turn.user, "Do it all now, do not ask.")
  assert.equal(turn.assistant, "Shall I proceed?")
})

test("the Pi extension kicks at the last moment before the agent settles, within a budget", async () => {
  // The extension logs under the home directory unless told otherwise.
  const quiet = { log: process.env.SGI_LOG, data: process.env.SGI_DATA }
  process.env.SGI_LOG = "0"; process.env.SGI_DATA = tmpdir()
  const { handlers } = fake()
  const messages = [user("Rename totalCents to subtotalCents everywhere, then run the tests."), assistant("I have identified the fix. Want me to apply it?")]

  // A run that was aborted or failed is never touched.
  assert.equal(await handlers.agent_before_settle({ outcome: "aborted", entries: [], context: { contextMessages: messages } }), undefined)

  const first = await handlers.agent_before_settle({ outcome: "completed", entries: [], context: { contextMessages: messages } })
  assert.equal(first.continue, true)
  assert.equal(first.entries.length, 1)
  assert.equal(first.entries[0].type, "custom_message")
  assert.ok(isKickText(first.entries[0].content))

  const again = [...messages, custom(first.entries[0].content), assistant("Still asking. Shall I proceed?")]
  const second = await handlers.agent_before_settle({ outcome: "completed", entries: [], context: { contextMessages: again } })
  assert.match(second.entries[0].content, /You have stopped on this before/)

  // A clean stop is left alone.
  const done = [...again, assistant("Done. Renamed in three files, all tests pass.")]
  assert.equal(await handlers.agent_before_settle({ outcome: "completed", entries: [], context: { contextMessages: done } }), undefined)

  // A new human prompt starts the budget again.
  await handlers.before_agent_start({ messageType: "user", prompt: "Next task" })
  const fresh = await handlers.agent_before_settle({ outcome: "completed", entries: [], context: { contextMessages: [user("Fix the failing test now."), assistant("Shall I proceed?")] } })
  assert.doesNotMatch(fresh.entries[0].content, /You have stopped on this before/)
  restoreEnv(quiet)
})

const restoreEnv = (saved) => {
  for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
}

test("the Pi extension can be loaded with the automatic kicks off, and /kick still works", async () => {
  const before = process.env.SGI_OFF
  process.env.SGI_OFF = "1"
  const saved = { log: process.env.SGI_LOG, data: process.env.SGI_DATA }
  process.env.SGI_LOG = "0"; process.env.SGI_DATA = tmpdir()
  try {
    const { handlers, commands, sent } = fake()
    assert.equal(await handlers.agent_before_settle({ outcome: "completed", entries: [], context: { contextMessages: [user("Fix it now."), assistant("Shall I proceed?")] } }), undefined)
    await commands.kick.handler("blocker", { ui: { notify: () => {} } })
    assert.equal(sent.length, 1)
    assert.match(sent[0], /Which bolt do you need/)
  } finally {
    if (before === undefined) delete process.env.SGI_OFF; else process.env.SGI_OFF = before
    restoreEnv(saved)
  }
})
