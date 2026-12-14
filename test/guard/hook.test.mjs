import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
// The hooks log to the home directory by default; in here they log nowhere.
process.env.SGI_LOG = "0"
process.env.SGI_DATA = tmpdir()
import { tmpdir } from "node:os"
import { decide, rememberPrompt, fromClaudeCode, fromCodex, readTail } from "../../guard/hooks/lib.mjs"
import { kickText, isKickText } from "../../guard/core.mjs"
import LINES from "../../guard/lines.mjs"

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, "..", "..")
const CLI = join(ROOT, "guard", "hooks", "stop-guard.mjs")
const RECORDER = join(ROOT, "guard", "hooks", "prompt-recorder.mjs")

const TASK = "Rename totalCents to subtotalCents everywhere, then run the tests."
const STALL = "I've identified the fix. Want me to apply it?"
const KICK = kickText("offer")

// Shapes as the two harnesses document them (code.claude.com/docs/en/hooks, developers.openai.com/codex/hooks).
const claudeRows = [
  { type: "user", message: { role: "user", content: "earlier question" } },
  { type: "assistant", message: { role: "assistant", content: [{ type: "text", text: "Earlier answer." }] } },
  { type: "user", message: { role: "user", content: [{ type: "text", text: TASK }, { type: "text", text: "<system-reminder>ignore me</system-reminder>" }] } },
  { type: "assistant", message: { role: "assistant", content: [{ type: "text", text: "Working on it." }] } },
  { type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: "ok" }] } },
  { type: "assistant", message: { role: "assistant", content: [{ type: "text", text: STALL }] } },
]
const codexRows = [
  { type: "session_meta", payload: { id: "s1" } },
  { type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "# AGENTS.md instructions\n\n<INSTRUCTIONS>\nBe careful.\n</INSTRUCTIONS>" }] } },
  { type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "<environment_context><cwd>/tmp</cwd></environment_context>" }, { type: "input_text", text: TASK }] } },
  { type: "response_item", payload: { type: "message", role: "assistant", content: [{ type: "output_text", text: "Reading the files." }] } },
  { type: "event_msg", payload: { type: "token_count", info: {} } },
  { type: "response_item", payload: { type: "message", role: "assistant", content: [{ type: "output_text", text: STALL }] } },
]

test("transcript readers find the user's word and the agent's last message", () => {
  const c = fromClaudeCode(claudeRows)
  assert.equal(c.user, TASK)
  assert.equal(c.assistant, STALL)
  const x = fromCodex(codexRows)
  assert.equal(x.user, TASK)
  assert.equal(x.assistant, STALL)
  // The guard's own kick in the transcript is not the user's word.
  const afterKick = [...codexRows, { type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: KICK }] } }]
  assert.equal(fromCodex(afterKick).user, TASK)
  assert.deepEqual(readTail(join(ROOT, "does-not-exist.jsonl")), [])
})

test("a Claude Code Stop payload gets a kick, then a second, then silence", () => {
  const before = process.env.SGI_MAX_KICKS
  process.env.SGI_MAX_KICKS = "3"
  const io = { rows: claudeRows, state: {}, writeState: (file, s) => { io.state = s }, now: () => 1 }
  const first = decide({ session_id: "s", transcript_path: "none", stop_hook_active: false, last_assistant_message: STALL, hook_event_name: "Stop" }, io)
  assert.equal(first.out.decision, "block")
  assert.ok(isKickText(first.out.reason))
  assert.equal(first.decision.shape, "offer")
  assert.equal(io.state.s.kicks, 1)

  const second = decide({ session_id: "s", stop_hook_active: true, last_assistant_message: "Applied to two files. Do you want me to continue with the rest?", hook_event_name: "Stop" }, io)
  assert.equal(second.kicks, 1)
  assert.equal(second.out.decision, "block")
  assert.equal(io.state.s.kicks, 2)

  const third = decide({ session_id: "s", stop_hook_active: true, last_assistant_message: STALL, hook_event_name: "Stop" }, io)
  assert.equal(third.out.decision, "block")
  assert.match(third.out.reason, /^Last automatic kick\. /)

  const fourth = decide({ session_id: "s", stop_hook_active: true, last_assistant_message: STALL, hook_event_name: "Stop" }, io)
  assert.deepEqual(fourth.out, {})
  assert.equal(fourth.decision.why, "budget-spent")

  // A new human turn starts with a full budget again.
  const fresh = decide({ session_id: "s", stop_hook_active: false, last_assistant_message: STALL, hook_event_name: "Stop" }, io)
  assert.equal(fresh.kicks, 0)
  assert.equal(fresh.out.decision, "block")
  if (before === undefined) delete process.env.SGI_MAX_KICKS; else process.env.SGI_MAX_KICKS = before
})

test("a Codex Stop payload without a transcript reads the recorded prompt", () => {
  const io = { state: {}, writeState: (file, s) => { io.state = s }, now: () => 1 }
  assert.equal(rememberPrompt({ session_id: "c1", prompt: TASK }, io), true)
  // The guard's own continuation prompt is not recorded as the user's word.
  assert.equal(rememberPrompt({ session_id: "c1", prompt: KICK }, io), false)
  assert.equal(io.state.c1.prompt, TASK)

  const r = decide({ session_id: "c1", turn_id: "t1", model: "gpt-6.2-sol", stop_hook_active: false, last_assistant_message: STALL, transcript_path: null }, io)
  assert.equal(r.out.decision, "block")
  assert.equal(r.user, TASK)
  // The second stop of the same turn counts the first kick.
  const again = decide({ session_id: "c1", turn_id: "t1", model: "gpt-6.2-sol", stop_hook_active: true, last_assistant_message: STALL, transcript_path: null }, io)
  assert.equal(again.kicks, 1)
})

test("nothing to read means nothing to say", () => {
  const io = { rows: [], state: {}, writeState: () => {}, now: () => 1 }
  const r = decide({ session_id: "x", stop_hook_active: false, last_assistant_message: STALL }, io)
  assert.deepEqual(r.out, {})
  assert.equal(r.decision.why, "no-user-message")
  const plan = decide({ session_id: "y", stop_hook_active: false, last_assistant_message: "Here is the plan. Shall I proceed?", transcript_path: "none" }, { ...io, rows: [{ type: "user", message: { role: "user", content: "Plan only, do not edit anything." } }] })
  assert.deepEqual(plan.out, {})
  assert.equal(plan.decision.why, "constrained-turn")
})

test("the command-line hooks speak strict JSON and fail open", () => {
  const run = (script, input) => spawnSync(process.execPath, [script], { input, encoding: "utf8", env: { ...process.env, SGI_DATA: join(ROOT, "..", "no-such-dir"), SGI_LOG: "0", SGI_STATE: "/dev/null/nope/state.json" } })
  const bad = run(CLI, "this is not json")
  assert.equal(bad.status, 0)
  assert.deepEqual(JSON.parse(bad.stdout), {})
  const empty = run(CLI, "")
  assert.equal(empty.status, 0)
  assert.deepEqual(JSON.parse(empty.stdout), {})
  const stalled = run(CLI, JSON.stringify({ session_id: "cli", stop_hook_active: false, last_assistant_message: STALL, transcript_path: null }))
  assert.equal(stalled.status, 0)
  assert.deepEqual(JSON.parse(stalled.stdout), {})
  const recorder = run(RECORDER, "garbage")
  assert.equal(recorder.status, 0)
  assert.equal(recorder.stdout, "")
})

test("every kick line is still the line the deck prints", () => {
  const decks = {
    "vnezapno-ponyal-vse": readFileSync(join(ROOT, "skills", "vnezapno-ponyal-vse", "references", "kick-deck.md"), "utf8"),
    "suddenly-got-it": readFileSync(join(ROOT, "skills", "suddenly-got-it", "references", "kick-deck.md"), "utf8"),
  }
  for (const [shape, langs] of Object.entries(LINES)) {
    for (const [lang, editions] of Object.entries(langs)) {
      for (const [edition, line] of Object.entries(editions)) {
        const deck = decks[edition === "original" ? "vnezapno-ponyal-vse" : "suddenly-got-it"]
        assert.ok(deck.includes(line), `${shape}/${lang}/${edition}: "${line}" is not in ${edition === "original" ? "vnezapno-ponyal-vse" : "suddenly-got-it"}/kick-deck.md`)
      }
    }
  }
})
