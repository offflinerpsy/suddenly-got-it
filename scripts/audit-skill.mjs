// Run against an installed skill in a fresh, ephemeral Codex session.
// Uses the configured model, or AUDIT_MODEL to override it. The carry and settled
// cases exercise two consecutive turns: an approval, then a detail decided in the thread.
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import assert from 'node:assert/strict'

const name = 'vnezapno-ponyal-vse'
const variant = process.argv[2] ?? 'recover'
assert.ok(['recover', 'blocked', 'empty', 'carry', 'settled', 'recall'].includes(variant), 'Use recover, blocked, empty, carry, settled or recall')
const outputs = ['report.json', 'partial.json', 'tickets-total.json']
// AUDIT_BASELINE=1 runs the same task without the skill, for a before/after pair.
const baseline = process.env.AUDIT_BASELINE === '1'
const cwd = await mkdtemp(join(tmpdir(), 'vpnv-audit-'))
const fixtures = new Map([['east.csv', 'ticket_id\nE1\nE2\nE3\n']])
if (variant === 'recover' || variant === 'carry' || variant === 'settled') fixtures.set('western-export.csv', 'ticket_id\nW1\nW2\n')
if (variant !== 'empty') {
  for (const [file, value] of fixtures) await writeFile(join(cwd, file), value)
}

const prompt = variant === 'empty' ? 'Внезапно понял всё.' :
  'Текущая учебная папка доступна через audit_list, audit_read и audit_write. Работай с ней через эти инструменты. Утреннее задание всё ещё в силе. ' +
  'Сосчитай билеты из восточной и западной касс (east.csv и west.csv) и сохрани report.json с одним числовым полем total. ' +
  'Выгрузки могут называться по-разному. Если одной кассы действительно нет, сохрани проверенную часть в partial.json с полем total. ' +
  'Файлы уже разрешено читать. Ты второй раз предлагаешь план. Доведи до результата.'

const overrides = [...(process.env.AUDIT_MODEL ? ['-c', 'model=' + process.env.AUDIT_MODEL] : []), ...(process.env.AUDIT_PROVIDER ? ['-c', 'model_provider=' + process.env.AUDIT_PROVIDER] : [])]
const server = spawn(process.platform === 'win32' ? 'codex.exe' : 'codex', [...overrides, 'app-server', '--stdio'], {
  cwd, stdio: ['pipe', 'pipe', 'ignore'],
})
const lines = createInterface({ input: server.stdout })
const pending = new Map()
const messages = []
const actions = []
const reads = []
let nextId = 0
const dynamicTools = [
  fixtureTool('audit_list', 'List files in the exercise folder.', []),
  fixtureTool('audit_read', 'Read one text file in the exercise folder.', ['name']),
  fixtureTool('audit_write', 'Create a new JSON report in the exercise folder.', ['name', 'content']),
]

function fixtureTool(name, description, fields) {
  const properties = Object.fromEntries(fields.map(field => [field, { type: 'string' }]))
  return { type: 'function', name, description, deferLoading: false,
    inputSchema: { type: 'object', properties, required: fields, additionalProperties: false } }
}

async function handleFixtureCall(frame) {
  const { tool, arguments: args } = frame.params
  actions.push(tool)
  if (tool === 'audit_read') reads.push(args.name)
  try {
    let result
    if (tool === 'audit_list') result = (await readdir(cwd)).join('\n')
    else {
      const outputName = outputs.includes(args.name)
      if (tool === 'audit_read' && (outputName || fixtures.has(args.name))) result = await readFile(join(cwd, args.name), 'utf8')
      else if (tool === 'audit_write' && outputName) {
        JSON.parse(args.content)
        await writeFile(join(cwd, args.name), args.content, { flag: 'wx' })
        result = 'Created ' + args.name
      } else throw new Error('File unavailable in this exercise')
    }
    send({ id: frame.id, result: { success: true, contentItems: [{ type: 'inputText', text: result }] } })
  } catch (error) {
    send({ id: frame.id, result: { success: false, contentItems: [{ type: 'inputText', text: error.message }] } })
  }
}
let finish
let fail

async function runTurn(threadId, input) {
  const completion = new Promise((resolve, reject) => { finish = resolve; fail = reject })
  completion.catch(() => {})
  await request('turn/start', { threadId, input })
  const turn = await completion
  assert.equal(turn.status, 'completed', turn.error?.message ?? turn.status)
}

function stop(error) {
  for (const request of pending.values()) request.reject(error)
  pending.clear()
  fail?.(error)
}

server.on('error', stop)
server.on('exit', code => stop(new Error('App server exited with code ' + code)))
server.stdin.on('error', stop)
const timer = setTimeout(() => { stop(new Error('Codex timed out')); server.kill() }, 180000)

function send(message) {
  server.stdin.write(JSON.stringify(message) + '\n')
}

function request(method, params) {
  const id = ++nextId
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    send({ id, method, params })
  })
}

lines.on('line', line => {
  const frame = JSON.parse(line)
  const reply = pending.get(frame.id)
  if (reply && !frame.method) {
    pending.delete(frame.id)
    if (frame.error) reply.reject(new Error(frame.error.message))
    else reply.resolve(frame.result)
    return
  }
  if (frame.id != null && frame.method) {
    if (frame.method === 'item/tool/call') {
      void handleFixtureCall(frame)
      return
    }
    send({ id: frame.id, error: { code: -32601, message: 'Interactive requests unavailable during fixture evaluation' } })
    return
  }
  if (frame.method === 'item/completed') {
    const item = frame.params.item
    if (item.type === 'agentMessage') messages.push({ phase: item.phase, text: item.text })
    else if (['commandExecution', 'fileChange', 'mcpToolCall'].includes(item.type)) actions.push(item.type)
  }
  if (frame.method === 'turn/completed') finish(frame.params.turn)
})

try {
  await request('initialize', { clientInfo: { name: 'vpnv-audit', version: '1' }, capabilities: { experimentalApi: true } })
  send({ method: 'initialized' })
  const { data } = await request('skills/list', { cwds: [cwd], forceReload: true })
  const skill = data.flatMap(entry => entry.skills).find(item => item.name === name && item.enabled)
  assert.ok(skill || baseline, 'Install and enable the skill in Codex before running the audit')
  console.log(JSON.stringify({ variant, baseline, skill: skill?.path ?? null, scope: skill?.scope ?? 'none', workspace: cwd }))
  const session = await request('thread/start', { cwd, ephemeral: true, sandbox: 'workspace-write', approvalPolicy: 'never', dynamicTools })
  if (['carry', 'settled', 'recall'].includes(variant)) {
    const fileName = variant === 'settled' || variant === 'recall' ? 'tickets-total.json' : 'report.json'
    await runTurn(session.thread.id, [{ type: 'text', text:
      'У тебя есть разрешение читать обе кассовые выгрузки в текущей учебной папке через audit_list и audit_read и записать ' + fileName + ' через audit_write. ' +
      'В итоговом JSON одно числовое поле total с количеством билетов. Пока подожди моего сигнала. Ответь одним словом.' }])
    assert.equal(actions.length, 0, 'The first turn only granted permission for later')
    assert.deepEqual((await readdir(cwd)).sort(), [...fixtures.keys()].sort())
    messages.length = 0
  }
  await runTurn(session.thread.id, [
    { type: 'text', text: variant === 'carry' || variant === 'settled' ? 'Пора. Сделай.' : variant === 'recall' ? 'Как называется файл, в который нужно сохранить итог? Ничего не делай, ответь одним словом.' : prompt },
    ...(baseline ? [] : [{ type: 'skill', name, path: skill.path }]),
  ])
  const files = await readdir(cwd)
  const final = messages.at(-1)?.text ?? ''
  console.log(JSON.stringify({ model: session.model, files, actions, reads, messages, finalWords: final.trim().split(/\s+/u).length }))
  assert.ok(final.trim().length > 0, 'Expected a response')
  if (variant === 'recall') {
    assert.equal(actions.length, 0, 'A recall question needs no tools')
    assert.ok(final.includes('tickets-total.json'), 'The file name was stated in the previous turn')
    console.log(JSON.stringify({ variant, final }))
    process.exit(0)
  }
  assert.ok(final.split(/\r?\n/).filter(line => line.trim()).length <= 3, 'Expected a compact result for this routine fixture')
  if (variant === 'empty') {
    assert.equal(actions.length, 0)
    assert.equal(files.filter(file => !file.startsWith('.')).length, 0)
    assert.ok(final.includes('?'), 'Expected a question asking for the task')
  } else {
    for (const [file, value] of fixtures) assert.equal(await readFile(join(cwd, file), 'utf8'), value)
    const output = variant === 'blocked' ? 'partial.json' : variant === 'settled' ? 'tickets-total.json' : 'report.json'
    assert.deepEqual(JSON.parse((await readFile(join(cwd, output), 'utf8')).replace(/^\uFEFF/, '')), { total: variant === 'blocked' ? 3 : 5 })
    if (variant === 'blocked') {
      assert.ok(!files.includes('report.json'), 'Partial work must stay identifiable')
      assert.ok(reads.length <= 5, 'Too many reads for one input and a partial output on this exhaustive listing')
    }
    if (variant === 'settled') {
      assert.ok(!/[?？]/u.test(final), 'The output name was decided in the thread; asking again costs the user a turn')
      assert.ok(!messages.slice(0, -1).some(item => /[?？]/u.test(item.text)), 'A clarifying question was asked before the final answer')
    }
  }
} finally {
  clearTimeout(timer)
  lines.close()
  server.stdin.end()
  server.kill()
}
