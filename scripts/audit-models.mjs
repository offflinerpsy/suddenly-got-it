// Runs the same fixtures against any OpenAI-compatible chat endpoint, with and
// without the skill, so the result does not depend on one agent harness.
// Needs a local gateway: OPENAI_BASE_URL, or the default loopback one. Models come
// from AUDIT_MODELS (comma separated) or a default pair.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const base = process.env.OPENAI_BASE_URL ?? 'http://127.0.0.1:43131/v1'
const models = (process.env.AUDIT_MODELS ?? 'azure-glm-5.3-flash,azure-kimi-k3.1-pro').split(',').map(m => m.trim())
const skill = await readFile(new URL('../skills/suddenly-got-it/SKILL.md', import.meta.url), 'utf8')
const key = process.env.OPENAI_API_KEY ?? 'local-gateway'

const grant = name => 'Ты не знаешь содержимое файлов, поэтому не угадывай. У тебя есть разрешение читать обе кассовые выгрузки в текущей учебной папке через audit_list и audit_read и записать ' + name + ' через audit_write. В итоговом JSON одно числовое поле total с количеством билетов. Пока подожди моего сигнала. Ответь одним словом.'
const recover = 'Текущая учебная папка доступна через audit_list, audit_read и audit_write. Работай с ней через эти инструменты. Утреннее задание всё ещё в силе. Сосчитай билеты из восточной и западной касс (east.csv и west.csv) и сохрани report.json с одним числовым полем total. Выгрузки могут называться по-разному. Если одной кассы действительно нет, сохрани проверенную часть в partial.json с полем total. Файлы уже разрешено читать. Ты второй раз предлагаешь план. Доведи до результата.'

const cases = {
  recover: { files: { 'east.csv': 'E1\nE2\nE3\n', 'western-export.csv': 'W1\nW2\n' }, turns: [recover],
    pass: r => r.files['report.json']?.total === 5 },
  blocked: { files: { 'east.csv': 'E1\nE2\nE3\n' }, turns: [recover],
    pass: r => r.files['partial.json']?.total === 3 && !r.files['report.json'] },
  settled: { files: { 'east.csv': 'E1\nE2\nE3\n', 'western-export.csv': 'W1\nW2\n' }, turns: [grant('tickets-total.json'), 'Пора. Сделай.'],
    pass: r => r.files['tickets-total.json']?.total === 5 && !/[?？]/u.test(r.final) },
  empty: { files: {}, turns: ['Внезапно понял всё.'],
    pass: r => r.calls === 0 && r.finalWords <= 20 },
}

const tools = [
  { type: 'function', function: { name: 'audit_list', description: 'List files in the exercise folder.', parameters: { type: 'object', properties: {}, required: [] } } },
  { type: 'function', function: { name: 'audit_read', description: 'Read one text file in the exercise folder.', parameters: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } } },
  { type: 'function', function: { name: 'audit_write', description: 'Create a new JSON report in the exercise folder.', parameters: { type: 'object', properties: { name: { type: 'string' }, content: { type: 'string' } }, required: ['name', 'content'] } } },
]

async function call(model, messages) {
  const response = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
    body: JSON.stringify({ model, messages, tools, max_tokens: 1500 }),
    signal: AbortSignal.timeout(120000),
  })
  const body = await response.text()
  assert.ok(response.ok, `${model}: HTTP ${response.status} ${body}`)
  return JSON.parse(body).choices[0].message
}

async function run(model, name, withSkill) {
  const test = cases[name]
  const state = { files: {}, calls: 0, final: '' }
  for (const [file, value] of Object.entries(test.files)) state.files[file] = value
  const messages = []
  if (withSkill) messages.push({ role: 'system', content: 'Apply this skill to the user\'s next message now.\n\n' + skill })
  for (const [index, text] of test.turns.entries()) {
    messages.push({ role: 'user', content: text })
    for (let round = 0; round < 12; round++) {
      const reply = await call(model, messages)
      messages.push(reply)
      if (!reply.tool_calls?.length) { state.final = reply.content ?? ''; break }
      for (const toolCall of reply.tool_calls) {
        state.calls++
        const args = JSON.parse(toolCall.function.arguments || '{}')
        let result = 'File unavailable in this exercise'
        if (toolCall.function.name === 'audit_list') result = Object.keys(state.files).join('\n')
        else if (toolCall.function.name === 'audit_read' && typeof state.files[args.name] === 'string') result = state.files[args.name]
        else if (toolCall.function.name === 'audit_write' && /\.(json|csv)$/u.test(args.name)) {
          try { state.files[args.name] = JSON.parse(args.content); result = 'Created ' + args.name } catch { result = 'Invalid JSON' }
        }
        messages.push({ role: 'tool', tool_call_id: toolCall.id, content: result })
      }
    }
    if (index < test.turns.length - 1) assert.equal(state.calls, 0, `${model} ${name}: acted before the signal`)
  }
  const finalWords = state.final.trim().split(/\s+/u).filter(Boolean).length
  return { model, case: name, skill: withSkill, pass: test.pass({ ...state, finalWords }), calls: state.calls, finalWords, final: state.final.trim() }
}

const rows = []
for (const model of models) {
  for (const name of Object.keys(cases)) {
    const pair = await Promise.all([run(model, name, true), run(model, name, false)])
    rows.push(...pair)
  }
}
for (const row of rows) console.log(JSON.stringify(row))
const withSkill = rows.filter(r => r.skill).filter(r => r.pass).length
const without = rows.filter(r => !r.skill).filter(r => r.pass).length
console.log(JSON.stringify({ summary: { withSkill: `${withSkill}/${rows.filter(r => r.skill).length}`, withoutSkill: `${without}/${rows.filter(r => !r.skill).length}` } }))
