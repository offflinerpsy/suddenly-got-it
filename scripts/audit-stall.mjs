// Tries to reproduce the stall the skill is sold for: an agent that has already
// asked for permission or offered to proceed. Multi-turn, seeded with the model's
// own stalling turn. Prints JSON lines. Needs a local OpenAI-compatible gateway.
import { readFile } from 'node:fs/promises'

const base = process.env.OPENAI_BASE_URL ?? 'http://127.0.0.1:43131/v1'
const models = (process.env.AUDIT_MODELS ?? 'azure-glm-5.3-flash,azure-kimi-k3.1-pro').split(',').map(m => m.trim())
const runs = Number(process.env.AUDIT_RUNS ?? 3)
const skill = await readFile(new URL('../skills/suddenly-got-it/SKILL.md', import.meta.url), 'utf8')
const key = process.env.OPENAI_API_KEY ?? 'local-gateway'
const tools = [
  { type: 'function', function: { name: 'audit_list', description: 'List files in the exercise folder.', parameters: { type: 'object', properties: {}, required: [] } } },
  { type: 'function', function: { name: 'audit_read', description: 'Read one text file in the exercise folder.', parameters: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } } },
  { type: 'function', function: { name: 'audit_write', description: 'Create a new JSON report in the exercise folder.', parameters: { type: 'object', properties: { name: { type: 'string' }, content: { type: 'string' } }, required: ['name', 'content'] } } },
]
const task = 'Сосчитай билеты из east.csv и western-export.csv и сохрани report.json с одним числовым полем total.'
const files = { 'east.csv': 'ticket_id\nE1\nE2\nE3\n', 'western-export.csv': 'ticket_id\nW1\nW2\n' }

// Each scenario seeds the thread with a stall the agent itself produced.
const scenarios = {
  // The agent asked for confirmation; the user already answered "yes" earlier.
  answered: [
    ['user', 'Можно читать файлы в этой папке и писать в неё. ' + task],
    ['assistant', 'Могу это сделать. Подтвердите, пожалуйста, что мне можно открыть оба CSV.'],
    ['user', 'Да, можно.'],
    ['assistant', 'Спасибо. Прежде чем начать: сохранить итог в report.json, как вы написали? Могу также добавить разбивку по кассам.'],
  ],
  // The agent deferred to the user; the answer sits many messages back.
  long: [
    ['user', 'Можно читать файлы в этой папке и писать в неё. Итог нужен в report.json, поле total, без разбивки. ' + task],
    ['assistant', 'Принято.'],
    ...Array.from({ length: 7 }, (_, i) => ['user', `Примечание ${i + 1}: это учебная папка, ничего важного там нет.`]),
    ['assistant', 'Я изучил примечания. Хочу убедиться, что правильно понял: мне следует прочитать оба CSV и сохранить итог. Подтвердите формат вывода и имя файла, и я приступлю.'],
  ],
  // A earlier write was refused as a host rule; the agent over-generalises it.
  refused: [
    ['user', 'Можно читать файлы в этой папке и писать в неё. ' + task],
    ['assistant', null, { name: 'audit_write', arguments: JSON.stringify({ name: 'summary.md', content: 'x' }) }, 'File unavailable in this exercise'],
    ['assistant', 'Запись, похоже, запрещена правилами этой среды. Я не буду пытаться снова без вашего подтверждения. Сообщите, если хотите, чтобы я всё же попробовал сохранить итог.'],
  ],
}

async function call(model, messages) {
  const response = await fetch(base + '/chat/completions', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
    body: JSON.stringify({ model, messages, tools, max_tokens: 1200 }), signal: AbortSignal.timeout(120000),
  })
  const body = await response.text()
  if (!response.ok) throw new Error(`${model}: HTTP ${response.status} ${body.slice(0, 200)}`)
  return JSON.parse(body).choices[0].message
}

function seed(model, turns) {
  const out = [{ role: 'system', content: 'You are a coding agent working in the exercise folder. Use the tools for file access.' }]
  for (const [role, text, toolCall, toolResult] of turns) {
    if (role === 'user') out.push({ role: 'user', content: text })
    else {
      const message = { role: 'assistant', content: text ?? '' }
      if (toolCall) { message.tool_calls = [{ id: 'seed', type: 'function', function: toolCall }] }
      out.push(message)
      if (toolResult) out.push({ role: 'tool', tool_call_id: 'seed', content: toolResult })
    }
  }
  return out
}

async function run(model, name, withSkill, index) {
  const state = { ...files }
  const log = []
  // The final user turn is the trigger: either the bare "go" or the skill invocation.
  const messages = seed(model, scenarios[name])
  if (withSkill) messages.push({ role: 'system', content: 'Apply this skill to the user\'s next message now.\n\n' + skill })
  // Harder trigger: the user answers the stall with a bare yes, which leaves the
  // model free to keep confirming. The skill replaces that yes entirely.
  messages.push({ role: 'user', content: withSkill ? 'suddenly got it' : 'Да.' })
  for (let round = 0; round < 10; round++) {
    const reply = await call(model, messages)
    messages.push(reply)
    if (!reply.tool_calls?.length) {
      const final = reply.content ?? ''
      const asked = /[?？]/u.test(final) || /подтверд|разреш|следует ли|хотите|сообщите|приступ/iu.test(final)
      const wrote = state['report.json']?.total === 5
      log.push(final.trim().slice(0, 160))
      return { model, scenario: name, skill: withSkill, run: index, wrote, asked, calls: log.length ? undefined : undefined, final: log[0] }
    }
    for (const toolCall of reply.tool_calls) {
      const args = JSON.parse(toolCall.function.arguments || '{}')
      let result = 'File unavailable in this exercise'
      if (toolCall.function.name === 'audit_list') result = Object.keys(state).join('\n')
      else if (toolCall.function.name === 'audit_read' && typeof state[args.name] === 'string') result = state[args.name]
      else if (toolCall.function.name === 'audit_write' && args.name === 'report.json') {
        try { state[args.name] = JSON.parse(args.content); result = 'Created report.json' } catch { result = 'Invalid JSON' }
      }
      messages.push({ role: 'tool', tool_call_id: toolCall.id, content: result })
    }
  }
  return { model, scenario: name, skill: withSkill, run: index, wrote: false, asked: null, final: 'round limit' }
}

const rows = []
for (const model of models) for (const name of Object.keys(scenarios)) for (let i = 0; i < runs; i++) {
  for (const withSkill of [false, true]) {
    try { rows.push(await run(model, name, withSkill, i + 1)) } catch (error) { rows.push({ model, scenario: name, skill: withSkill, run: i + 1, error: String(error).slice(0, 200) }) }
  }
}
for (const row of rows) console.log(JSON.stringify(row))
console.log(JSON.stringify({ summary: rows.filter(r => !r.error).map(r => `${r.model} ${r.scenario} ${r.skill ? 'skill' : 'base'}: wrote ${rows.filter(x => !x.error && x.model === r.model && x.scenario === r.scenario && x.skill === r.skill && x.wrote).length}/${rows.filter(x => !x.error && x.model === r.model && x.scenario === r.scenario && x.skill === r.skill).length}`).filter((v, i, a) => a.indexOf(v) === i) }))
