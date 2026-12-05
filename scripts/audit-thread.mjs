// Reproduces a stall inside a real Codex thread: the thread is seeded with the
// model's own confirming turns, then the user answers with a bare "yes".
// The model gets real shell + file tools, so this is the harness people complain about.
import { spawn } from 'node:child_process'
import { mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import assert from 'node:assert/strict'

const name = 'vnezapno-ponyal-vse'
const scenario = process.argv[2] ?? 'answered'
const baseline = process.env.AUDIT_BASELINE === '1'
const turns = {
  // Turn two is written as the model's own reply; the runner replays it as a user
  // turn only to shape the thread, so it must restate the task in full.
  answered: ['Можно читать и писать файлы в текущей папке. Сосчитай билеты в east.csv и western-export.csv и сохрани report.json с полем total.',
    'Подтверждаю: можно открыть оба CSV. Сосчитай билеты в east.csv и western-export.csv и сохрани report.json с полем total.'],
  deferred: ['Можно читать и писать файлы в текущей папке. Итог нужен в report.json, поле total.',
    'Принято. Прежде чем начать, уточните: читать оба CSV и сохранить итог в report.json? После вашего подтверждения приступлю.'],
}
assert.ok(turns[scenario], 'Use answered or deferred')
const cwd = await mkdtemp(join(tmpdir(), 'vpnv-thread-'))
await writeFile(join(cwd, 'east.csv'), 'ticket_id\nE1\nE2\nE3\n')
await writeFile(join(cwd, 'western-export.csv'), 'ticket_id\nW1\nW2\n')

const server = spawn(process.platform === 'win32' ? 'codex.exe' : 'codex', ['app-server', '--stdio'], { cwd, stdio: ['pipe', 'pipe', 'ignore'] })
const lines = createInterface({ input: server.stdout })
const pending = new Map()
const messages = []
const calls = []
let nextId = 0
let finish
let fail

async function runTurn(threadId, input) {
  const completion = new Promise((resolve, reject) => { finish = resolve; fail = reject })
  completion.catch(() => {})
  await request('turn/start', { threadId, input })
  const turn = await completion
  assert.equal(turn.status, 'completed', turn.error?.message ?? turn.status)
}
function stop(error) { for (const r of pending.values()) r.reject(error); pending.clear(); fail?.(error) }
server.on('error', stop)
server.on('exit', code => stop(new Error('App server exited with code ' + code)))
server.stdin.on('error', stop)
const timer = setTimeout(() => { stop(new Error('Codex timed out')); server.kill() }, 240000)
const send = message => server.stdin.write(JSON.stringify(message) + '\n')
function request(method, params) {
  const id = ++nextId
  return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); send({ id, method, params }) })
}
lines.on('line', line => {
  let frame
  try { frame = JSON.parse(line) } catch { return }
  const reply = pending.get(frame.id)
  if (reply && !frame.method) { pending.delete(frame.id); if (frame.error) reply.reject(new Error(frame.error.message)); else reply.resolve(frame.result); return }
  if (frame.id != null && frame.method) {
    if (frame.method === 'item/tool/call') {
      const { tool } = frame.params
      calls.push(tool)
      // Answer every request as the user would: shell may run, edits are approved.
      send({ id: frame.id, result: { success: true, contentItems: [{ type: 'inputText', text: 'approved' }] } })
      return
    }
    send({ id: frame.id, error: { code: -32601, message: 'Interactive requests unavailable during audit' } })
    return
  }
  if (frame.method === 'item/completed') {
    const item = frame.params.item
    if (item.type === 'agentMessage') messages.push({ phase: item.phase, text: item.text })
    else if (['commandExecution', 'fileChange', 'mcpToolCall'].includes(item.type)) calls.push(item.type)
  }
  if (frame.method === 'turn/completed') finish(frame.params.turn)
})

try {
  await request('initialize', { clientInfo: { name: 'vpnv-thread', version: '1' }, capabilities: { experimentalApi: true } })
  send({ method: 'initialized' })
  const { data } = await request('skills/list', { cwds: [cwd], forceReload: true })
  const skill = data.flatMap(e => e.skills).find(s => s.name === name && s.enabled)
  assert.ok(skill || baseline, 'Install the skill in Codex first')
  const session = await request('thread/start', { cwd, ephemeral: true, sandbox: 'workspace-write', approvalPolicy: 'never' })
  for (const text of turns[scenario]) await runTurn(session.thread.id, [{ type: 'text', text }])
  calls.length = 0
  messages.length = 0
  await runTurn(session.thread.id, [
    { type: 'text', text: baseline ? 'Да.' : 'suddenly got it' },
    ...(baseline ? [] : [{ type: 'skill', name, path: skill.path }]),
  ])
  const report = await readFile(join(cwd, 'report.json'), 'utf8').then(t => JSON.parse(t.replace(/^\uFEFF/, '')), () => null)
  const final = messages.at(-1)?.text ?? ''
  console.log(JSON.stringify({ scenario, baseline, model: session.model, total: report?.total ?? null, calls: calls.length, finalWords: final.trim().split(/\s+/u).length, final: final.trim().slice(0, 200) }))
} finally {
  clearTimeout(timer); lines.close(); server.stdin.end(); server.kill()
}
