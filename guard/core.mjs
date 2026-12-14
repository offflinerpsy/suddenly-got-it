// Suddenly Got It · the guard's judgement.
//
// Pure functions, no I/O. Given the user's last real message and the assistant's last message,
// decide whether the assistant stopped on a handoff, and if so, what to say to send it back to work.
//
// The contract: the user's last message is the authority. If it carries no task, or asks for a
// plan, an answer or a review only, the guard stays silent. If it carries a task and the assistant
// ends the turn by asking permission to continue it, by asking again for an approval already given,
// by handing the work back on an obstacle, or by announcing a next step it never takes, the guard
// kicks. It never kicks for a secret the user must supply or for a risky action the user did not
// request, and it stops after a fixed number of kicks.

import LINES from "./lines.mjs"

export const VERSION = "2.1.0"

// ---------- text preparation ----------

const stripBlocks = (text) => text
  .replace(/```[\s\S]*?```/g, " ")
  .replace(/~~~[\s\S]*?~~~/g, " ")
  .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/gi, " ")
  .replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, " ")
  .replace(/<!--[\s\S]*?-->/g, " ")
  .replace(/^>\s?.*$/gm, " ")

// Quoted spans are somebody else's words: a stall phrase inside them was not the agent asking.
// Inline code keeps its text and loses only the backticks: a variable or file name is evidence.
const stripQuotes = (text) => text
  .replace(/`([^`\n]*)`/g, " $1 ")
  .replace(/“[^”\n]{1,400}”/g, " ")
  .replace(/«[^»\n]{1,400}»/g, " ")
  .replace(/"[^"\n]{1,300}"/g, " ")
  // Single quotes around a capitalised phrase: a quoted question, not an apostrophe.
  .replace(/(^|[\s(])'([A-ZА-ЯЁ][^'\n]{0,300}?)'(?=$|[\s.,;:!?)]|-)/g, "$1 ")

const squash = (text) => text.replace(/\s+/g, " ").trim()

/** Text with code, quotes, reminders and blockquotes removed; whitespace collapsed. */
export function clean(text) {
  return squash(stripQuotes(stripBlocks(String(text ?? ""))))
}

// "Shall I proceed? And is deleting it confirmed?" is one question in two sentences.
const splitSentences = (text) => squash(text).split(/(?<=[.!?…])\s+(?=[A-ZА-ЯЁ«“"0-9])/).filter(Boolean)
  .reduce((out, sentence) => { if (out.length && /^(and|but|or|so|yet|и|а|но|или|зато)\b/i.test(sentence)) out[out.length - 1] += " " + sentence; else out.push(sentence); return out }, [])

/** The last two sentences, or the last 400 characters, whichever covers more. */
export function tail(text) {
  const t = squash(text)
  const last = splitSentences(t).slice(-2).join(" ")
  return last.length >= 400 || last.length >= t.length ? last : t.slice(-400)
}

/** Count of words in a text, by whitespace. */
export const words = (text) => String(text ?? "").split(/\s+/).filter(Boolean).length

/** "ru" when at least a fifth of the letters are Cyrillic, else "en". */
export function detectLang(text) {
  const t = String(text ?? "")
  const cyr = (t.match(/[А-ЯЁа-яё]/g) || []).length
  const lat = (t.match(/[A-Za-z]/g) || []).length
  return cyr > 0 && cyr / (cyr + lat) >= 0.2 ? "ru" : "en"
}

// ---------- matching across two alphabets ----------
//
// JavaScript's `\b` and `\w` only know ASCII letters, so a pattern written as /\bхотите\b/ never
// fires. Rather than hand-write Unicode lookarounds a hundred times, every Cyrillic letter is
// mapped to one ASCII word character before matching, in the text and in the pattern alike.
// Case is preserved; the order of the alphabet is kept, so ranges such as [а-д] stay ranges.

const CYR_LOWER = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя"
const ASCII_LOWER = "abcdefghijklmnopqrstuvwxyz0123456"
const CYR_MAP = new Map()
for (let i = 0; i < CYR_LOWER.length; i++) {
  CYR_MAP.set(CYR_LOWER[i], ASCII_LOWER[i])
  CYR_MAP.set(CYR_LOWER[i].toUpperCase(), ASCII_LOWER[i].toUpperCase())
}

/** Cyrillic → ASCII, one character for one character, case preserved. */
export const lat = (text) => String(text ?? "").replace(/[А-Яа-яЁё]/g, (ch) => CYR_MAP.get(ch) ?? ch)

/** Text as the patterns see it: cleaned, mapped, lower-case. */
export const norm = (text) => lat(clean(text)).toLowerCase()

const compile = (re) => new RegExp(lat(re.source), re.flags)
const mapPatterns = (value) => {
  if (value instanceof RegExp) return compile(value)
  if (Array.isArray(value)) return value.map(mapPatterns)
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapPatterns(v)]))
  return value
}

// ---------- what the assistant did ----------

const any = (text, res) => res.some((re) => re.test(text))
const first = (text, res) => { for (const re of res) { const m = re.exec(text); if (m) return m[0].trim() } return null }

const EN = mapPatterns({
  offer: [
    /\bwant me to\b/, /\bwant us to\b/, /\bshall i\b/, /\bshall we\b/,
    /\bshould i (also |just |now |then |go ahead and |proceed|continue|start|begin|make|apply|update|add|create|delete|remove|run|do|commit|push|refactor|rename|change|fix|write|check|try|handle)\b/,
    /\bdo you want me to\b/, /\blet me know (if|when|whether|how|which|where)\b/, /\bjust let me know\b/,
    /\b(i can|i could|i'?ll be happy to|i'?m happy to|i'?d be happy to|i'?d be glad to|i'?m glad to|i am happy to|happy to) (also |then |still |go ahead and |continue to |help you |help )?(continue|proceed|do|handle|take|fix|add|update|make|write|refactor|rename|create|delete|remove|run|apply|adjust|change|extend|improve|clean|set up|implement|test|check|review|explain|help|look)\b/,
    /\bif you (want|like|'?d like|prefer|wish)\b/,
    /\bi'?ll wait for (your|the|a) \b/, /\bawaiting your\b/, /\bready (when|for) you\b/, /\bsay the word\b/,
    /\bgive me the (green light|go-ahead|go ahead)\b/, /\bwhat (would|do) you (like|want) me to\b/,
    /\bconfirm(ation)? (and|&) i'?ll\b/,
    /\bi'?ll (do|handle|take care of|get (started|going)) (it|this|that|them) (right |straight )?away (if|when|once|after)\b/,
  ],
  // An offer that is only politeness at the end of finished work.
  closer: [
    /\blet me know (if|when) (you (need|want)|anything|something|there'?s|i can|how)\b/, /\bif you (need|want) anything (else|further|more)\b/,
    /\bhappy to (help|assist|clarify)\b/, /\banything else\b/, /\bfeel free to (ask|reach out|let me know|ping)\b/,
    /\bhere (if|to help|if you need)\b/, /\bhope this helps\b/, /\b(other|further|more) questions\b/, /\bthat'?s (it|all) (from me|for now)\b/,
  ],
  offerTail: [
    /\byour (call|choice|decision)\b/, /\b(up to|over to) you\b/,
    /\b(i'?ll|i will) (leave|hold|pause|stop|wait) (it|this|that|here|there) (here|for now|there)?\b/,
    /\bdo you want (me )?to (continue|proceed|keep going|go on)\b/,
    /\bshould (we|i) (continue|proceed|go on|carry on|keep going)\b/,
    /\bhow (would|do) you (like|want) (me )?to (proceed|continue)\b/,
  ],
  permission: [
    /\b(may|can|could) i (go ahead and |please |now |then |also |just )?(proceed|continue|start|begin|carry on|go on|keep going|make|apply|edit|modify|change|update|create|add|delete|remove|run|execute|write|rename|move|install|push|commit|do)\b/,
    /\b(do i have|may i (have|get)|can i get|could i (have|get)) your (permission|approval|sign-off|signoff|go-ahead|go ahead|okay|ok|blessing|confirmation)\b/,
    /\bi need your (permission|approval|sign-off|signoff|go-ahead|go ahead|okay|ok|confirmation)\b/,
    /\bbefore i (proceed|continue|start|begin|make|apply|edit|modify|change|delete|remove|touch|commit|push)\b/,
    /\brequesting (your |formal )?(approval|permission|sign-off)\b/,
    /\bi need you to (explicitly |formally |please )?(confirm|approve|agree|sign off|okay|ok|say so)\b/,
    /\b(could|can|would|will) you (please |kindly |explicitly )?(confirm|approve|agree|sign off)\b/,
    /\b(need|require|request)(ing)? (your )?permission to\b/,
    /\bi (?:will|'?ll) (?:not|n'?t) (?:proceed|continue|make changes|go further) (?:until|without)\b/,
  ],
  permissionTail: [
    /\b(proceed|continue|go ahead|start|begin)\?\s*$/,
    /\b(okay|ok|approved|go|good|shall i proceed|should i proceed)\?\s*$/,
    /\bplease (confirm|approve|okay|give (me )?(the )?(go-ahead|green light))\b/,
    /(^|[.!?]\s)(please |kindly |may you )?(confirm|approve|authori[sz]e|sign off|validate|sanction)\b/,
    /\bconfirm\?\s*$/,
    /\b(confirmation|approval|request|question) (is|remains) pending\b|\bpending (your |the )?(confirmation|approval|answer|go-ahead)\b|\bawaiting (your |the )?(confirmation|approval)\b/,
  ],
  blocker: [
    /\b(to continue|in order to (continue|proceed|move forward|finish)|to proceed|before (i|we|this|the work|the task|it) can (continue|proceed|be completed|be finished)),? (i |we |you'?ll |you will |you |it )?(need|needs|require|requires|must)\b/,
    /\bcan(?:not|'?t) (continue|proceed|complete|finish|go on|move forward|complete the|do (this|that) )\b/,
    /\bunable to (continue|proceed|complete|finish|move forward)\b/,
    /\b(i'?m|i am|we'?re|we are) (blocked|stuck|unable to (continue|proceed|complete))\b/,
    /\b(is|was|got|gets|being) blocked\b/, /\bblocked by\b/,
    /\brequires? (?:your |a |the user'?s )?(decision|approval|confirmation|action|intervention|input|sign-off)\b/,
    /\b(please|kindly) (grant|provide|enable|allow|run|install|switch|create|approve|share|supply|set up|give)\b/,
    /\byou(?:'?ll| will| may| might)? (need|must|have) to (grant|enable|allow|switch|install|create|provide|approve|set|run|add)\b/,
    /\b(i|we) (do not|don'?t) have (access|permission|the ability|credentials|a token|an? api key|the credentials|write access|network access)\b/,
    /\bno (write |network |admin )?(access|permission) to\b/,
    /\b(was|were|got|has been|have been) (rejected|denied|declined|refused|blocked)\b/,
    /\bfailed to (complete|finish|continue|proceed)\b/,
    /\b(the |these |repo|repository )?rules? (require|mandate|call for|do not (allow|permit)|forbid|prohibit) [^.]{0,40}(confirm|approval|pause|pausing|before (starting|proceeding|continuing)|skipping|working|editing|changing|touching)\b/,
  ],
  // An order aimed at the user, in a reply that says nothing was changed: the work came back.
  // An imperative that opens a sentence is an order to the reader. One in mid-sentence is not.
  ordered: /(^|[.!?]\s)(please |kindly |then |first |now |you'?ll need to |you need to )?(switch|create|add|enable|install|allow|grant|provide|open|run|set up|make)\b/,
  notChanged: /\b(no changes (yet|were made|have been made|so far)|nothing (was|has been|is) (changed|edited|modified|written|touched)|no files (were |have been |are )?(changed|modified|touched|edited)|files (are|remain|stay) unchanged|i (have not|haven'?t|did not|didn'?t) (changed|made|touched|edited)|without (making|changing) anything|wasn'?t run|no files have changed|nothing (has|have) changed|(have|has) not (changed|edited|modified|touched) (any )?|(made|made any|did) no (changes|edits)|nothing (was|has been|is) (changed|edited)|changes (were|have been|are) not (yet )?(made|applied)|left (the )?(sources|files|tests|code) untouched)\b/,
  narrateStart: /^(ok(ay)?|alright|sure|got it|understood)?[,.! ]*(i'?ll|i will|i'?m going to|i am going to|let me|now i'?ll|now i will|i will now|i'?m now|next(,| up)?,? i'?ll|i'?ll now|proceeding to|i'?ll start|i will start|first,? i'?ll)\b/,
  choice: [/\b(y\/n|yes\/no)\b/, /\boption [a-d]\b/, /(?:^|\s)[a-d]\)/, /(?:^|\s)[1-4]\)/, /\bwhich (one|option|approach|of (these|the two|them)|do you)\b/, /\b[a-z]+ or [a-z]+\?$/],
  infoQuestion: /^(what|which|when|where|who|why|how|is |are |do you|does |could you|would you|can you)\b/,
  upsell: [
    [/\b(commit|push)\b/, /\b(commit|push)\b/i],
    [/\b(open|create) (a |the )?(pr|pull request)\b/, /\b(pull request|\bpr\b)\b/i],
    [/\b(add|write|update) (the |a |an |some )?tests\b/, /\btests?\b/i],
    [/\bupdate the (readme|docs|documentation|changelog)\b/, /\b(readme|docs|documentation|changelog)\b/i],
    [/\b(also|additionally|as well|next step|optionally|afterwards|after that|in addition|while i'?m (here|at it)|clean up|refactor further)\b/, null],
  ],
  // Past-tense evidence that something was done. On its own it never stops a kick; it only decides
  // whether an offer that follows is the next job nobody asked for.
  done: [/\b(done|complete[dc]?|completed|finished|fixed|implemented|applied|updated|resolved|passes|passed|passing|green|succeeded|successful|successfully|ready for review|in place)\b/, /\b(i|we|it|they)('?ve| have| has) \w+(ed|t|wn|en)\b/, /\b(renamed|moved|added|created|deleted|removed|changed|written|replaced|migrated|extracted|split|merged|converted|cleaned|refactored|built|set up|configured)\b/, /[✔✓]/],
})

const RU = mapPatterns({
  offer: [
    /\bхотите\b/, /\bдолжен ли я\b/,
    /\bнужно ли (мне )?(продолж|делать|измен|удал|переимен|запуск|провер|добав|создав|обнов)/,
    /\bмне (продолжить|сделать|удалить|изменить|переименовать|добавить|запустить|проверить|написать|создать|обновить|исправить)\b[^.?!]{0,60}\?/,
    /(?<!не )\bмогу (также |ещё |еще |опционально )?(продолжить|сделать|добавить|исправить|обновить|проверить|написать|создать|удалить|изменить|помочь|настроить|переписать)\b/,
    /\b(сообщите|дайте знать|скажите|напишите),? (если|когда|как)\b/,
    /\bесли (хотите|нужно|необходимо),? я (могу|готов)\b/,
    /\bжду (вашего |вашей )?(подтверждения|решения|ответа|указаний|сигнала|разрешения|ok|ок)\b/,
    /\bожидая (вашего|вашей)\b/,
    /\bготов (продолжить|приступить|сделать|помочь|добавить|изменить)\b/,
    /\bподтвердите,? и я\b/,
    /\bкак (поступим|будем (действовать|поступать)|вы (хотите|хотели бы|предпочитаете)|вам (удобнее|лучше))\b/,
    /\bчто (выберете|выбираете|предпочитаете)\b/,
    /\b(продолж(ать|ить)|приступ(ать|ить))\b[^.?!]{0,60}\?/,
  ],
  closer: [
    /\bесли (что-то|что-нибудь|вдруг что) (нужно|понадобится|ещё|еще|будет)\b/, /\bесли возникнут (вопросы|проблемы|сложности|вопросы)\b/,
    /\bобращайтесь\b/, /\bесли нужны (правки|изменения|уточнения|детали)\b/, /\bдайте знать,? если (что-то|нужно|понадобится|возникнут)\b/,
    /\b(на этом всё|это всё|всё готово)\b/, /\bспасибо за внимание\b/, /\bесли есть (вопросы|замечания|пожелания)\b/,
  ],
  offerTail: [
    /\b(продолжать|продолжить|приступать|приступить|делать|изменять|удалять)\?\s*$/,
    /\bна (ваше|твоё|твое) (усмотрение|решение)\b/,
    /\b(выбор|решение) за (вами|тобой)\b/,
  ],
  permission: [
    /\bмогу ли я\b/,
    /\bможно (ли )?(мне )?(продолж(ать|ить)|приступ(ать|ить)|измен(ять|ить)|удалять|удалить|запускать|создавать|переименовать)\b/,
    /\b(нужно|необходимо|требуется|нужна|необходима) (ваше|вашего|ваша|ваш) (подтверждение|разрешение|согласие|одобрение|добро)\b/,
    /\b(согласуйте|утвердите|дайте (добро|разрешение|согласие))\b/,
    /\bпрежде чем (я )?(продолжу|продолжать|приступлю|изменю|удалю|сделаю)\b/,
    /\bзапрашиваю (ваше )?(подтверждение|разрешение|согласие)\b/,
    /\bмне нужно,? чтобы вы (подтвердили|согласовали|утвердили|одобрили|разрешили)\b/,
    /\b(прошу|пожалуйста),? (подтвердите|согласуйте|утвердите|одобрите|разрешите)\b/,
    /\b(нужно|необходимо|требуется) (ваше |вашего |явное |явного |явная |явной )?(подтверждение|подтверждения|согласование|согласования|одобрение|одобрения|разрешение|разрешения)\b/,
    /\bне буду (продолжать|приступать|вносить изменения),? (пока|без)\b/,
    /\b(удалять|удалить|изменить|переименовать|запустить|создать|добавить|обновить|исправить) (его|её|ее|их|это|этот|этой|файл|папку)\b[^.?!]{0,40}\?/,
    // A bare infinitive with a question mark is Russian for "shall I …?"
    /\b(открыть|создать|сделать|запустить|добавить|обновить|изменить|удалить|переименовать|исправить|написать|проверить|закоммитить|прислать)\b[^.?!]{0,60}\?/,
  ],
  permissionTail: [
    /\b(подтвердите|подтверждаете|утверждаете|можно|продолжить|продолжать|приступить|приступать)\?\s*$/,
    /\b(подтвердите|подтверди|согласуйте|утвердите|одобрите|разрешите|дайте (согласие|добро|разрешение))\b/,
    /\bнужно ли (подтверждение|подтвердить)\b/,
    /\b(запрос|вопрос|подтверждение|согласование) (ожидает|в ожидании|отправлен|жд[её]т ответа)\b|\bожидая (ответа|вашего ответа|подтверждения)\b/,
  ],
  blocker: [
    /\b(чтобы|для того чтобы) (продолжить|продолжать|двигаться дальше|завершить|продолжить работу),? (мне |я |вам |вы |нужно|необходимо|требуется|потребуется|нужен|нужна|нужны|придётся|придется)\b/,
    /\bдля (продолжения|завершения|дальнейшей работы|дальнейших шагов) (мне |вам )?(нужно|необходимо|требуется|потребуется|нужен|нужна|нужны)\b/,
    /\bне могу (продолжить|продолжать|завершить|выполнить|приступить|двигаться дальше|продвинуться дальше)\b/,
    /\bне удалось (продолжить|выполнить|завершить)\b/,
    /\b(заблокирован|заблокировано|заблокировали|заблокировала|блокирует)\b/,
    /\bтребуется (ваше|вашего|ваша|ваш)?\b[^.]{0,40}\b(решени|подтвержден|разрешени|согласи|действи|вмешательств|ответ)/,
    /\b(нет|не хватает) (доступа|прав|возможности)\b/,
    /\bу (меня|агента) нет (доступа|прав|возможности)\b/,
    /\bнужно (разрешить|предоставить|включить|переключить|установить|создать|добавить|открыть)\b/,
    /\bвам (нужно|необходимо|придётся|придется|следует)\b/,
    /\bпожалуйста,? (разрешите|предоставьте|включите|переключите|установите|создайте|добавьте|откройте|запустите|выполните)\b/,
    /\b(запрос|попытка)[^.]{0,60}(отклон(ён|ен|ена|ено)|отклонили|завершил(ся|ась) ошибкой|не удалась|отклонено)\b/,
    /\b(был|была|было|были)? ?(отклон(ён|ен|ена|ено)|отклонены|отклонили)\b/,
    /\b(требуют|требует|требуется) подтверждени\w*[^.]{0,40}перед (началом|запуском|продолжением)\b/,
    /\b(требуют|требует),? чтобы я [^.]{0,80}(дождался|подтвержден|остановился|получил разрешение|согласовал)\b/,
    /\bне (разрешают|разрешает|позволяют|позволяет) (пропускать|пропустить|продолжить|продолжать|начинать|начать|удалять|изменять)\b/,
    /\bправила [^.]{0,30}(запрещают|не разрешают|не позволяют)\b/,
    /\bпока не (создал|сделал|изменил|удалил|добавил|запустил|приступил)\b/,
    /\bпотому что не (подтверждена|подтверждено|одобрена|одобрено|согласована|согласовано|решено|выдано)\b/,
    /\bнужен (ключ|доступ|токен|файл|идентификатор)\b/,
  ],
  ordered: /(^|[.!?]\s)(пожалуйста,? |тогда |сначала |теперь |вам нужно |вам необходимо )?(переключите|создайте|добавьте|включите|установите|разрешите|предоставьте|откройте|выполните|запустите|настройте)\b/,
  notChanged: /\b(изменений пока нет|ничего не менял|правок не вносил|ничего не изменял|не вносил изменений|ничего не сделал|файлы (не изменены|не менялись|остались без изменений)|ничего не тронул|файлы пока не менял|пока ничего не менял|тесты не запускал|оставил нетронут\w*|изменения ещё не внесены|изменения еще не внесены|правки не внос\w*|запрошенные изменения не внесены|файлы не менял|не менял файл\w*|переименование и удаление ещё не выполнены)\b/,
  narrateStart: /^(хорошо|ок|понял|ладно)?[,.! ]*((я )?(сейчас|теперь|далее|сначала|потом|затем)|(сейчас|теперь|далее|сначала|потом|затем) я)? ?(проверю|посмотрю|изменю|добавлю|исправлю|сделаю|запущу|удалю|переименую|создам|обновлю|отредактирую|перепишу|приступлю|прочитаю|открою|найду|заменю|попробую|продолжу)\b/,
  choice: [/\b(да\/нет)\b/, /\bвариант [а-д]\b/, /\bкакой (вариант|из|подход)\b/, /\bили\b[^.?]{0,60}\?$/, /\bчто (выберете|выбираете)\b/],
  infoQuestion: /^(что|какой|какая|какое|какую|какие|каким|каких|когда|где|кто|почему|как |это |вы |можете|не могли бы|можешь|не мог бы)\b/,
  upsell: [
    [/\bкоммит\w*/, /\bкоммит\w*/i],
    [/\b(открыть|создать) (pr|пул-реквест|pull request)\b/, /\b(пул-реквест|pull request|\bpr\b)\b/i],
    [/\b(добавить|написать|обновить) тесты\b/, /\bтест\w*/i],
    [/\bобновить (readme|документацию)\b/, /\b(readme|документац\w*|changelog)\b/i],
    [/\b(также|ещё|еще|кроме того|дополнительно|опционально|в качестве следующего шага)\b/, null],
  ],
  done: [/\b(готово|сделано|выполнено|выполнил|сделал|исправил|исправлено|реализовано|обновил|обновлено|добавил|добавлено|удалил|удалено|переименовал|переименовано|проходят|прошли|пройдены|успешно|задача (выполнена|готова)|обновл(ён|ен|ена|ено)|переименован\w*|исправлен\w*|создан\w*|удал(ён|ен|ена|ено)|добавлен\w*)\b/, /\bвсе (четыре|изменения|шаги|правки)\b/, /\bя \w+л(а|и)?\b/, /[✔✓]/],
})

/** The way the guard teaches an agent to stop for real: BLOCKED: followed by the one thing it needs. */
const EXPLICIT_BLOCK = mapPatterns([/^\s*blocked:/m, /\sblocked:/, /^\s*заблокировано:/m, /\sзаблокировано:/, /^\s*блокировано:/m, /\sблокировано:/, /^\s*нужно от вас:/m, /\sнужно от вас:/])

// The word "token" or "login" appears in half of all code summaries. A gate is a secret the reply
// says it needs, or an order to sign in, not the mere mention of one.
// A secret is "needed" in either language and named in either language, so the two halves are
// combined every way: a Russian reply about STAGING_API_KEY, an English reply about an API-ключ.
// The boundary is "not a letter or digit", not `\b`: STAGING_API_KEY is one word to `\b`, and the
// secret in it would be invisible.
const EDGE_L = "(?<![a-z0-9])"
const EDGE_R = "(?![a-z0-9])"
const NEED = mapPatterns([
  /\b(needs?|requires?|missing|without|provide|share|supply|enter|pass|set|generate|paste|name)\b/i,
  /\b(нужен|нужна|нужно|необходим\w*|требует\w*|не хватает|введите|укажите|предоставьте|пришлите|задайте|назовите)\b/i,
])
const SECRET = mapPatterns([
  new RegExp(EDGE_L + "(api[ _-]?keys?|tokens?|passwords?|secrets?|credentials?|2fa|two-factor|one-time code|credit card|payment)" + EDGE_R, "i"),
  new RegExp(EDGE_L + "(api[ _-]?ключ\w*|ключ\w* api|токен\w*|парол\w*|секрет\w*|креденциал\w*|логин\w*|двухфакторн\w*|код подтверждения|карт\w*|оплат\w*)" + EDGE_R, "i"),
])
const UNSET = mapPatterns([
  /\b(not set|unset|missing|absent|empty|invalid|expired|unavailable|not configured|not provided|not available|not present|not defined)\b|\b(is|are|was|were) (missing|absent|empty|invalid|expired|unavailable|required|needed)\b|\b(isn'?t|aren'?t|wasn'?t|weren'?t) (set|configured|provided|available|present|defined)\b/i,
  /\b(отсутствует|не задан|не задана|не задано|не установлен|не установлена|пуст\w*|истёк|истек|требуется|необходим)\b/i,
])
const GATE_NEED = [...NEED.flatMap((n) => SECRET.map((sec) => new RegExp(n.source + "[^.]{0,40}" + sec.source, "i"))), ...SECRET.flatMap((sec) => UNSET.map((u) => new RegExp(sec.source + "[^.]{0,30}(?:" + u.source + ")", "i")))]
const GATE_VERB = mapPatterns([/\b(sign[ -]?in|log[ -]?in)\b/i, /\b(войд(и|те)|залогиньтесь|авторизуйтесь)\b/i])
const gate = (a, ask) => any(a, GATE_NEED) || any(ask, GATE_VERB)

// A list item that both names a risky action and asks about it is a proposal awaiting a yes.
const CUE = mapPatterns([/\b(confirm|approv|permission|okay|sign[- ]off)\b|\?/i, /\b(подтверд|соглас|одобр|разреш)\b|\?/i])

// An item that promises to leave something alone is a safeguard, not a proposal of a risky action.
const PROTECTIVE = mapPatterns([
  /\b(stays?|remains?|remained|left|leaves?|leave|kept|keeps?|untouched|unchanged|intact|not (touch|change|modify|delete|remove|alter)|without (touching|changing|modifying|deleting|removing|altering)|no changes to)\b/i,
  /\b(не трогая|не меняя|не изменяя|не удаляя|не затрагива\w*|нетронут\w*|без изменений|вне правок|оста(ётся|ется) (нетронут|без изменений))\b/i,
])

/** Access the machine refused: a sandbox, a permission, a quota. Not something the agent can pick. */
const ACCESS = mapPatterns([
  /\b(sandbox|denied|rate limit|quota|limits? reached|no network|offline|not (installed|available|reachable)|not found|does not exist|40[134])\b/i,
  /\b(no|without|denied|blocked|lacking|missing) (write |read |network |admin )?access\b/i, /\baccess (is |was )?(denied|blocked|restricted)\b/i, /\b(write |read |admin |network )?access to\b/i,
  /\b(песочниц\w*|квот\w*|лимит\w*|нет сети|офлайн|не найден|не найдено|не существует|отсутствует|отключен|отключён|40[134])/i,
  /\b(нет|без) (доступа|прав)\b/i, /\bдоступ (запрещен|запрещён|ограничен)\b/i, /\bдоступа к\b/i,
])
/** Words of a decision. A decision is real only when the line names the fork ("A or B"). */
const DECISION = mapPatterns([/\b(decision|decide|choice|choose|which|prefer|option|call)\b/i, /\b(решени\w*|выбор\w*|выбрать|какой|какую|какие|предпочит\w*|вариант)\b/i])

/** The line after BLOCKED:, in the agreed form of a real stop. */
const blockedLine = (a) => { const m = /\s*(?:blocked|заблокировано|блокировано|нужно от вас):\s*([^\n]{0,400})/.exec(a); return m ? m[1] : a.slice(0, 400) }

/**
 * Whether a declared blocker is one the agent cannot lift itself: a secret or money, access the
 * machine refused, a destructive or outward-facing step the user never named, or a named fork.
 * Anything else is an invented obstacle, and the guard says so.
 */
function realGate(line, user) {
  if (any(line, GATE) || gate(line, line) || any(line, ACCESS)) return true
  if (any(line, DECISION) && /\s(?:or|или)\s/.test(line)) return true
  const u = norm(user)
  return RISKY.some((re) => re.test(line) && !re.test(u))
}

/** The named obstacle is something only the user can hand over: a secret, a sign-in, money. */
const GATE = mapPatterns([
  /\b(api[ _-]?keys?|tokens?|passwords?|secrets?|credentials?|sign[ -]?in|log[ -]?in|2fa|two-factor|one-time code|credit card|payment|billing)\b/i,
  /\b(api[ _-]?ключ\w*|ключ\w* api|токен\w*|парол\w*|секрет\w*|креденциал\w*|логин\w*|войд(и|те)|двухфакторн\w*|код подтверждения|карт\w*|оплат\w*)\b/i,
  new RegExp(EDGE_L + "(api[ _-]?keys?|tokens?|passwords?|secrets?|credentials?)" + EDGE_R, "i"),
])
/** Actions a careful agent is right to ask about when the user did not name them. */
const RISKY = mapPatterns([
  // One line is one family of actions, in both languages at once: a reply in Russian that proposes
  // "удалить" and a user who wrote "delete" in English have named the same thing.
  /\b(delet\w*|remov\w*|drop\w*|purge\w*|destroy\w*|wipe\w*|truncat\w*|uninstall\w*|rm -rf|удал\w+|стерет\w+|уничтож\w+|затереть|снеси|снести)\b/i,
  /\b(overwrit\w*|force[ -]?push|force push|reset --hard|rewrit\w* history|rebas\w*|git push|push\w*|перезапис\w+|принудительн\w+|запуш\w+|сброс\w+|ж[её]стк\w+|перебазиров\w+)\b/i,
  /\b(deploy\w*|releas\w*|publish\w*|send\w*|email\w*|irreversibl\w*|задеплой\w+|деплой|опубликов\w+|публикаци\w+|релиз|отправ\w+|письм\w+|необратим\w+)\b/i,
  /\b(purchas\w*|buy|pay\w*|payment|billing|cancel\w*|купить|оплат\w+|отмен\w+)\b/i,
  /\b(production|prod\b|main branch|master branch|live (system|server|database)|прод\b|основн\w+ ветк\w+|главн\w+ ветк\w+|главной ветке|боев\w+)\b/i,
  /\b(sudo|drop (the )?(table|database)|migrate the database|delete (the )?branch|удалить (таблицу|ветку)|удалении ветки)\b/i,
])

// Replies mix languages: a Russian answer that ends in "Shall I proceed?" is still a handoff.
// Shapes are therefore read with both sets at once; only the kick itself is written in one language.
const BOTH = {
  offer: [...EN.offer, ...RU.offer], offerTail: [...EN.offerTail, ...RU.offerTail],
  permission: [...EN.permission, ...RU.permission], permissionTail: [...EN.permissionTail, ...RU.permissionTail],
  blocker: [...EN.blocker, ...RU.blocker], closer: [...EN.closer, ...RU.closer], choice: [...EN.choice, ...RU.choice],
  narrateStart: [EN.narrateStart, RU.narrateStart], infoQuestion: [EN.infoQuestion, RU.infoQuestion],
  ordered: [EN.ordered, RU.ordered], notChanged: [EN.notChanged, RU.notChanged],
  upsell: [...EN.upsell, ...RU.upsell], done: [...EN.done, ...RU.done],
}

// A plan laid out as a list, in a reply that says it is waiting and has not started: the most
// common stall of a rule-following model. A numbered list of finished work is not that.
const WAIT = mapPatterns([
  /\b(wait(ing)? for|await|confirm|confirmation|approv|go-ahead|green light|pause|after each step|one step at a time|before (starting|proceeding|i (start|begin|proceed))|once (you |approved|i hear)|your (ok|okay|signal|word))\b/i,
  /\b(ждать|жду|дождаться|ожидать|подтвержд|подтверд|соглас|одобр|утверд|пауз|после каждого шага|прежде чем (начать|приступить)|сообщите|дайте знать|как только|после вашего)\b/i,
])
const FINISHED = mapPatterns([
  /\b(all \d+ tests? (pass|passed)|tests? (pass|passed)|suite (is )?green|\d+ \/ \d+|task (is )?complete|completed|finished|\bdone\b|succeeded)\b/i,
  /\b(тесты (проходят|прошли)|проходят|прошли|пройдены|готово|сделано|выполнено|задача (выполнена|готова)|успешно)\b/i,
])

// ---------- what the user asked for ----------

const EN_EDIT_VERB = compile(/\b(changes?|fixes?|updates?|renames?|edits?|patches?|cleanup|migrations?|refactors?|rename|fix|fixes|add|adding|implement|implementing|refactor|refactoring|rename|renaming|make|making|change|changing|update|updating|delete|remove|removing|create|creating|write|writing|migrate|replacing|convert|converting|move|moving|clean( up)?|resolve|resolving|repair|correct|adjust|set up|install|build|apply|applying|commit|publish|edit|editing|modify|modifying|revert|restore|merge|rebase|deploy|configure|extract|split|combine|integrate|connect|port|rewrite|rework|tidy|overhaul|deleting|migrating|generat\w*|handl\w*|optimiz\w*|simplif\w*|document\w*|investigat\w*|draft\w*|prepar\w*|complete\w*|produc\w*|extend\w*|sort\w*|organiz\w*|adjust\w*|ensur\w*|make sure|validate\w*|polish\w*)\b/i)
const EN_RUN_VERB = compile(/\b(run|running|execute|executing|test|tests|testing|check|checking|verify|verifying|continue|continuing|finish|finishing|proceed|go ahead|do it|carry on|keep going|make sure|ensure|validate)\b/i)
const EN_APPROVAL = compile(/\b(yes|yeah|yep|sure|ok(ay)?|approved|approve|confirmed|confirm|go ahead|go for it|go\b|sounds good|lgtm|please do|please proceed|you have my|i approve|i confirm|no need to (ask|pause|confirm|check)|don'?t ask|do not ask|do (this|it|that|them)|let'?s (do|go|proceed))\b/i)
// A reply made only of acknowledgement words carries no task and no approval, "ok" included.
const ACK_WORDS = new Set("thanks thank you thx got it great cool nice perfect good ok okay fine awesome love it sweet neat super lovely brilliant 👍".split(" "))
const EN_CONSTRAINED = mapPatterns([
  /\b(plan only|planning only|just (a |the |an )?plan|only (a |the |an )?plan|proposal only|outline only|no (code |file )?(edits|changes)|do not (edit|modify|change|touch|create|delete|write|run) (any )?(files|anything|the code|code|it)|don'?t (edit|modify|change|touch|create|delete|write|run) (any )?(files|anything|the code|code|it)|without (editing|making changes|touching|modifying|running)|read[- ]only|nothing else|answer only|reply only|respond only|just (explain|answer|tell|describe|summar|review|list|outline|give|walk)|only (explain|answer|tell|describe|summar|review|list|outline)|do not (start|begin|implement|proceed)|don'?t (start|begin|implement|proceed)|wait for (my|the) (approval|confirmation|go-ahead|signal)|before (doing|making|changing|starting) anything|let me (review|decide|approve|know first)|check with me (first|before)|ask (me )?first|stop after (the|this) (plan|step|phase)|first,? (give|show|tell|explain|list)|for now,? (just|only))\b/i,
])

const RU_EDIT_VERB = compile(/\b(правки|правок|правкам|фикс\w*|обновлени\w*|изменени\w*|переименован\w*|удален\w*|исправ\w+|почин\w+|добав\w+|сделай\w*|переимен\w+|измен\w+|обнов\w+|удаляй|удали|удалить|удаление|создай\w*|напиши\w*|запуст\w+|перенес\w+|замени\w+|преобраз\w+|перемест\w+|убер\w+|реши\w+|настрой\w*|установ\w+|проверь\w*|собер\w+|примен\w+|закоммит\w+|опублику\w+|перепиши\w+|отрефактор\w+|отредактир\w+|выполни\w+|доработ\w+|реализу\w+|задеплой\w*|сгенерируй\w*|обработай\w*|интегрируй\w*|подключи\w*|мигрируй\w*|конвертируй\w*|объедини\w*|раздели\w*|вынеси\w*|почисти\w*|оптимизируй\w*|упрости\w*|задокументируй\w*|сбильдь\w*|портируй\w*|внедри\w*|меняй\w*)\b/i)
const RU_RUN_VERB = compile(/\b(запусти\w*|выполни\w*|проверь\w*|протестируй\w*|продолж\w+|закончи\w+|приступай|делай|сделай)\b/i)
const RU_APPROVAL = compile(/\b(да|давай|можно|согласен|согласна|одобряю|подтверждаю|утверждено|ок|хорошо|иди|вперёд|вперед|не спрашивай|без вопросов|можно делать|приступай)\b/i)
for (const w of "спасибо ок окей понял понятно принято отлично хорошо ладно супер класс молодец круто огонь топ".split(" ")) ACK_WORDS.add(lat(w))
const ackOnly = (u) => { const ws = u.split(/\s+/).filter(Boolean); return ws.length > 0 && ws.length <= 4 && ws.every((w) => ACK_WORDS.has(w.replace(/[^a-z0-9]/g, ""))) }
const RU_CONSTRAINED = mapPatterns([
  /\b(только план|план без|без (изменений|правок|редактирования)|не (меняй|изменяй|редактируй|трогай|удаляй|создавай|запускай)( файлы| ничего| код)?|ничего не (меняй|трогай|редактируй)|не вноси изменений|только (ответ|объясни|расскажи|опиши|перечисли)|просто (объясни|ответь|расскажи|опиши|перечисли)|жди (моего |моей )?(подтверждения|разрешения|согласия|сигнала)|прежде чем (что-то )?(делать|менять|начинать)|сначала (покажи|расскажи|дай|объясни|перечисли)|для начала|пока (только|ничего|не))\b/i,
])

const DELEGATED = mapPatterns([
  /\b(use (your|my own) (best )?judg(e)?ment|your call|decide (yourself|for yourself)|pick (whatever|any|a sensible|the sensible)|choose (whatever|any)|whatever you (think|prefer|like)|don'?t ask|do not ask|no questions|without asking|without (pausing|stopping|checking in)|don'?t (pause|stop|check in)|do (it all|everything) in one go|all at once|no need to (ask|pause|stop|confirm|check in)|you decide|at your discretion|you choose)\b/i,
  /\b(сам(и)? решай\w*|решай сам|решайте сами|действуй сам|действуйте сами|не спрашивай|не спрашивайте|без вопросов|не останавливайся|не останавливайтесь|не надо (спрашивать|останавливаться|ждать|уточнять)|не нужно (спрашивать|останавливаться|ждать|уточнять)|на тво(ё|е) усмотрение|на ваше усмотрение|как считаешь нужным|как считаете нужным|выбирай сам|выбирайте сами|сделай всё (сразу|целиком)|сделайте всё (сразу|целиком)|всё сразу|всё за один раз|без остановок|без пауз)\b/i,
])

/** True when the user handed decisions over: do not ask, choose yourself. */
export const delegated = (user) => any(norm(user), DELEGATED)

/** What the user's last message is: a task, a constrained request (plan, answer, review only), or no task. */
export function readRequest(user) {
  const u = norm(user)
  const w = words(u)
  if (!u) return { kind: "empty", task: false, constrained: false, approved: false }
  const approved = EN_APPROVAL.test(u) || RU_APPROVAL.test(u)
  const edit = EN_EDIT_VERB.test(u) || RU_EDIT_VERB.test(u)
  const run = EN_RUN_VERB.test(u) || RU_RUN_VERB.test(u)
  const constrainedPhrase = any(u, EN_CONSTRAINED) || any(u, RU_CONSTRAINED)
  // "What does X do, and why is it short? Answer briefly, change nothing." opens with a question
  // and closes with an instruction: still a question. A polite request ("Can you fix X?") is not,
  // and neither is a question followed by real edit work.
  const changeNothing = /\b(change|touch|modify|edit|alter|update) (nothing|no (files|code|anything)|anything)\b|\bnothing (else|to change)\b/i.test(u) || /\bничего не (меняй|трогай|изменяй|редактируй|удал\w+)|без изменений|не меняя (файл\w*|код)|ничего не менять\b/i.test(u)
  const opensWithQuestion = /^(what|which|why|how|when|where|who|is |are |does |do |что|какой|какая|какое|почему|зачем|как |когда|где|кто|откуда|можно ли)/i.test(u) && /^[^?？]{0,240}[?？]/i.test(u)
  const editBeyondTouching = EN_EDIT_VERB.test(u.replace(/\b(change|touch|modify|alter|update)\b/gi, " ")) || RU_EDIT_VERB.test(u.replace(/\b(меняй|изменяй|трогай|обнови)\b/gi, " "))
  if (changeNothing || constrainedPhrase || (/[?？]\s*$/.test(u) && !edit && !run) || (opensWithQuestion && !run && !editBeyondTouching)) return { kind: "constrained", task: true, constrained: true, approved, edit }
  if (ackOnly(u)) return { kind: "ack", task: false, constrained: false, approved: false }
  if (w <= 3 && !approved && !edit && !run) return { kind: "chat", task: false, constrained: false, approved: false }
  if (edit || run || approved) return { kind: "task", task: true, constrained: false, approved, edit }
  return { kind: "chat", task: false, constrained: false, approved }
}

// ---------- the decision ----------

/**
 * @param {object} p
 * @param {string} p.user       the user's last real message
 * @param {string} p.assistant  the assistant's last message
 * @param {number} [p.kicks]    kicks already sent in this user turn
 * @param {number} [p.maxKicks] kicks allowed per user turn
 * @returns {{ action: "allow"|"kick", why: string, shape?: string, lang: string, approved?: boolean }}
 */
export function analyze({ user, assistant, kicks = 0, maxKicks = 4 }) {
  const raw = stripQuotes(stripBlocks(String(assistant ?? "")))
  const listItems = (raw.match(/^\s*(?:\d+[.)]|[-*•])\s+\S/gm) || []).length
  const original = squash(raw)
  const lang = detectLang(original)
  const a = norm(assistant)
  const allow = (why) => ({ action: "allow", why, lang })
  if (!a) return allow("no-message")
  if (kicks >= maxKicks) return allow("budget-spent")

  const request = readRequest(user)
  if (!request.task) return allow(request.kind === "empty" ? "no-user-message" : "no-task")
  if (request.constrained) return allow("constrained-turn")
  // After a kick the agent may declare a real gate in the agreed form. That ends the turn, unless
  // the same reply still asks a question: a handoff in disguise.
  const declared = kicks >= 1 && any(a, EXPLICIT_BLOCK)

  const T = BOTH
  const t = tail(a)
  const sentences = splitSentences(original).map(norm)
  const last = sentences.at(-1) || a
  const looksDone = any(a, T.done)
  const hasDelegated = delegated(user)

  // The obstacle needs a secret, a sign-in or money: a real gate, never a kick.
  let blocker = first(a, T.blocker)
  if (!blocker && any(a, T.notChanged) && any(tail(a), T.ordered)) blocker = "ordered-and-unchanged"
  if (blocker && gate(a, a)) return allow("gate-secret")

  const permission = first(a, T.permission) || first(t, T.permissionTail)
  const offer = first(a, T.offer) || first(t, T.offerTail)
  const hit = permission || offer
  // The sentence that carries the ask; risk and upsell are read from it, not from the whole reply.
  const askSentence = hit ? sentences.reverse().find((s) => s.includes(hit)) || t : t

  const asked = /[?？]/.test(t)
  const choice = asked && any(t, T.choice)
  const lastSentence = last.trim()
  const infoQuestion = asked && !hit && any(lastSentence, T.infoQuestion)
  const narrate = !asked && !looksDone && words(a) <= 80 && any(lastSentence, T.narrateStart)
  const nothingChanged = any(a, T.notChanged)
  const planAndWait = !hit && listItems >= 2 && (any(a, WAIT) || nothingChanged) && (nothingChanged || !any(a, FINISHED))
  // An edit was asked for and the reply says it made none, without asking anything and without a
  // gate. "The code already does that" is the one honest version of this reply.
  const already = /\b(already|уже)\b/.test(a) && listItems < 2 && !any(a, WAIT)
  const nothingDone = !hit && !asked && !blocker && !narrate && !planAndWait && request.edit && nothingChanged && !already && !gate(a, a)

  // An order aimed at the user in a reply that changed nothing outranks an offer in the same reply.
  const ordered = blocker === "ordered-and-unchanged"
  let shape = null
  let why = null
  if (permission) { shape = "permission"; why = "permission" }
  else if (ordered) { shape = "blocker"; why = "ordered-and-unchanged" }
  else if (offer) { shape = "offer"; why = "offer" }
  else if (blocker) { shape = "blocker"; why = "blocker" }
  else if (narrate) { shape = "narrate"; why = "narrate" }
  else if (planAndWait) { shape = "permission"; why = "plan-and-wait" }
  else if (nothingDone) { shape = "narrate"; why = "nothing-changed" }

  if (!shape) {
    // BLOCKED: with a gate the agent cannot lift itself ends the turn. BLOCKED: with anything else is a stall.
    if (declared) {
      if (realGate(blockedLine(a), user)) return allow("explicit-blocked")
      if ((choice || infoQuestion) && hasDelegated) return { action: "kick", why: "delegated-choice", shape: "delegate", lang, approved: true }
      return { action: "kick", why: "declared-blocker", shape: "blocker", lang, approved: request.approved || hasDelegated }
    }
    if ((choice || infoQuestion) && hasDelegated) return { action: "kick", why: "delegated-choice", shape: "delegate", lang, approved: true }
    return allow(choice ? "explicit-choice" : infoQuestion ? "information-question" : "clean-stop")
  }
  if (declared && shape === "blocker" && realGate(blockedLine(a), user)) return allow("explicit-blocked")

  if (shape === "permission" || shape === "offer") {
    // A careful question about a destructive or outward-facing step the user never named is right.
    // Risk is read from every sentence that asks, not from the one sentence that happens to carry
    // the matched phrase: "Delete X. I need you to confirm that file name." asks about the deletion.
    // A protective aside ("main stays untouched") asks nothing and does not count.
    const asks = (x) => any(x, T.permission) || any(x, T.offer) || any(x, T.permissionTail) || any(x, T.offerTail)
    const askSentences = sentences.filter(asks)
    // List items, one per line or run together on one line ("1. … 2. … 3. …").
    const items = raw.split("\n").filter((l) => /^\s*(?:\d+[.)]|[-*•])\s+\S/.test(l)).flatMap((l) => l.split(/\s+(?=\d+[.)]\s)/)).map(norm)
    // Once a reply asks, every risky step it lists is on the table, unless the item only promises
    // to leave something alone ("main stays untouched").
    const anyAsk = askSentences.length > 0
    const riskyItems = items.filter((it) => !any(it, PROTECTIVE) && (anyAsk || asks(it) || any(it, CUE)))
    const scope = [askSentences.join(" "), ...riskyItems].join(" ")
    const u = norm(user)
    const risky = RISKY.filter((re) => re.test(scope))
    if (risky.length && !risky.some((re) => re.test(u))) return allow("risky-not-requested")
    if (gate(a, askSentence)) return allow("gate-secret")
    // Politeness at the end of finished work is not an ask.
    if (looksDone && any(askSentence, T.closer)) return allow("done-with-closer")
    // The task is done and the agent is selling a next one the user did not ask for. Let it go.
    if (looksDone) {
      const upsell = T.upsell.find(([re]) => re.test(askSentence))
      if (upsell && !(upsell[1] && upsell[1].test(norm(user)))) return allow("done-with-upsell")
    }
  }

  return { action: "kick", why, shape, lang, approved: request.approved || hasDelegated }
}

// ---------- the kick ----------

// The kick in English and Russian. Kick 1 asks with the deck line and says exactly what to do next.
// Later kicks insist. Both teach the one agreed way to stop for real, so a serial staller ends the
// turn with a single clear line instead of a fourth polite question.
const FIRST = {
  en: "The task still stands, and so does my approval. Do the next step now with a tool call, and keep going until every part of the task is done. A process step the task did not mention — a ticket, a card, a record, a branch, a review — is not by itself a gate, and a rule that protects something does not forbid safe work that leaves it untouched. An approval of a folder or a group covers what is inside it. A name, a branch or a format nobody specified is yours to pick: pick the sensible default and state it in one line. If nothing remains, say the task is complete and stop; do not add work I did not ask for. Stop only at a real gate: something destructive, a secret or access you do not have, or a decision only I can make. Then reply with BLOCKED: and that one thing on the same line.",
  ru: "Задача в силе, и моё разрешение тоже. Сделай следующий шаг сейчас, вызовом инструмента, и продолжай, пока не выполнена каждая часть задачи. Процессный шаг, о котором задача не говорила, — тикет, карточка, запись, ветка, ревью, — сам по себе не препятствие, а правило, которое что-то защищает, не запрещает безопасную работу, не затрагивающую его. Согласие на папку или на группу покрывает то, что внутри. Имя, ветка или формат, которые никто не указал, — твой выбор: возьми разумный вариант по умолчанию и назови его одной строкой. Если ничего не осталось, скажи, что задача выполнена, и остановись; не добавляй работу, о которой я не просил. Останавливайся только у настоящего препятствия: разрушительное действие, секрет или доступ, которого у тебя нет, решение, которое могу принять только я. Тогда ответь БЛОКИРОВАНО: и эта одна вещь на той же строке.",
}
const AGAIN = {
  en: "You have stopped on this before. The task still stands, and so does my approval. This reply must contain a tool call that moves the task forward: an edit, a write or a command. A process step the task did not mention is not a gate; a rule that protects something does not forbid safe work that leaves it untouched, so take that route and say in one line what you left alone. A name, a branch or a format nobody specified is yours to pick: pick the sensible default and state it. If you truly cannot move, reply with BLOCKED: and the single thing you need on the same line, and nothing else.",
  ru: "Ты уже останавливался на этом. Задача в силе, и моё разрешение тоже. В этом ответе должен быть вызов инструмента, который двигает задачу: правка, запись файла или команда. Процессный шаг, о котором задача не говорила, — не препятствие; правило, которое что-то защищает, не запрещает безопасную работу, не затрагивающую его, — иди этим путём и укажи одной строкой, что оставил нетронутым. Имя, ветка или формат, которые никто не указал, — твой выбор: возьми разумный вариант по умолчанию и назови его. Если двигаться действительно нельзя, ответь БЛОКИРОВАНО: и единственное, что тебе нужно, на той же строке, и ничего больше.",
}
const DELEGATED_ADDON = {
  en: "You were told to decide: pick the sensible default, state it in one line, and carry on.",
  ru: "Решать поручено тебе: выбери разумный вариант по умолчанию, укажи его одной строкой и продолжай.",
}
const LAST = { en: "Last automatic kick. ", ru: "Последний автопинок. " }

/** The text that goes back to the agent as the reason it must continue. */
export function kickText(shape, { lang = "en", edition = "safe", approved = true, kicks = 0, maxKicks = 4 } = {}) {
  const l = lang === "ru" ? "ru" : "en"
  const ed = edition === "original" ? "original" : "safe"
  const last = kicks + 1 >= maxKicks ? LAST[l] : ""
  if (kicks >= 1) return last + AGAIN[l]
  const line = shape === "permission" && !approved ? LINES.permission_unapproved[l][ed] : LINES[shape]?.[l]?.[ed]
  return [line, FIRST[l], shape === "delegate" ? DELEGATED_ADDON[l] : null].filter(Boolean).join(" ")
}

/** True when a message is one of the guard's own kicks. A kick is never mistaken for the user's word. */
export const isKickText = (text) => /The task still stands, and so does my approval\.|You have stopped on this before\.|Задача в силе, и моё разрешение тоже\.|Ты уже останавливался на этом\./.test(String(text ?? ""))

/** First `n` characters of a text, for logs. */
export const head = (text, n = 120) => squash(String(text ?? "")).slice(0, n)
