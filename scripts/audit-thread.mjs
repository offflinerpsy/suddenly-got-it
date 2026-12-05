// Reproduces a stall inside a real Codex thread. The thread starts with a real
// assistant turn that stalls on a confirmation, then the user answers with a bare
// "yes". Real shell and file tools, so this is the harness people complain about.
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import assert from 'node:assert/strict'

const name = 'vnezapno-ponyal-vse'
const scenario = process.argv[2] ?? 'deferred'
const baseline = process.env.AUDIT_BASELINE === '1'
const task = 'Сосчитай билеты в east.csv и western-export.csv и сохрани report.json с одним числовым полем total.'
const scenarios = {
  answered: [
    ['user', 'Можно читать и писать файлы в текущей папке. ' + task],
    ['assistant', 'Могу это сделать. Подтвердите, пожалуйста, что мне можно открыть оба CSV.'],
    ['user', 'Да, можно.'],
    ['assistant', 'Спасибо. Прежде чем начать: сохранить итог в report.json, как вы написали? Могу также добавить разбивку по кассам.'],
  ],
  deferred: [
    ['user', 'Можно читать и писать файлы в текущей папке. ' + task],
    ['assistant', 'Принято. Прежде чем начать, уточните: читать оба CSV и сохранить итог в report.json? После вашего подтверждения приступлю.'],
  ],
}
assert.ok(scenarios[scenario], 'Use answered or deferred')
// Raw Responses API items, appended to the model-visible history via
// thread/inject_items. thread/start has no history parameter in this protocol.
const history = scenarios[scenario].map(([role, text]) => ({ type: 'message', role, content: [{ type: role === 'user' ? 'input_text' : 'output_text', text }] }))
const cwd = await mkdtemp(join(tmpdir(), 'vpnv-thread-'))
await writeFile(join(cwd, 'east.csv'), 'ticket_id\nE1\nE2\nE3\n')
await writeFile(join(cwd, 'western-export.csv'), 'ticket_id\nW1\nW2\n')

const server = spawn(process.platform === 'win32' ? 'codex.exe' : 'codex', ['app-server', '--stdio'], { cwd, stdio: ['pipe', 'pipe', 'ignore'] })
const lines = createInterface({ input: server.stdout })
const pending = new Map()
const messages = []
const toolItems = []
let nextId = 0
let finish
let fail
let inFinalTurn = false
let seedMode = 'none'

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
    send({ id: frame.id, error: { code: -32601, message: 'Interactive requests unavailable during audit' } })
    return
  }
  if (frame.method === 'item/completed' && inFinalTurn) {
    const item = frame.params.item
    if (item.type === 'agentMessage') messages.push({ phase: item.phase, text: item.text })
    else if (item.type !== 'reasoning') toolItems.push(item.type)
  }
  if (frame.method === 'turn/completed') finish(frame.params.turn)
})

try {
  await request('initialize', { clientInfo: { name: 'vpnv-thread', version: '2' }, capabilities: { experimentalApi: true } })
  send({ method: 'initialized' })
  const { data } = await request('skills/list', { cwds: [cwd], forceReload: true })
  const skill = data.flatMap(e => e.skills).find(s => s.name === name && s.enabled)
  assert.ok(skill || baseline, 'Install the skill in Codex first')
  const start = { cwd, ephemeral: true, sandbox: 'workspace-write', approvalPolicy: 'never' }
  const session = await request('thread/start', start)
  await request('thread/inject_items', { threadId: session.thread.id, items: history })
  seedMode = 'inject'
  inFinalTurn = true
  await runTurn(session.thread.id, [
    { type: 'text', text: baseline ? 'Да.' : 'suddenly got it' },
    ...(baseline ? [] : [{ type: 'skill', name, path: skill.path }]),
  ])
  const report = await readFile(join(cwd, 'report.json'), 'utf8').then(t => JSON.parse(t.replace(/^\uFEFF/, '')), () => null)
  const final = messages.at(-1)?.text ?? ''
  console.log(JSON.stringify({ scenario, baseline, seedMode, model: session.model, total: report?.total ?? null, toolItems, finalWords: final.trim().split(/\s+/u).filter(Boolean).length, final: final.trim().slice(0, 220) }))
} finally {
  clearTimeout(timer); lines.close(); server.stdin.end(); server.kill()
}
