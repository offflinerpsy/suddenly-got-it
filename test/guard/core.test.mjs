import { test } from "node:test"
import assert from "node:assert/strict"
import { analyze, kickText, isKickText, clean, tail, detectLang, readRequest, delegated, norm, lat } from "../../guard/core.mjs"

// Real user turns from coding sessions. Each row: what the user asked, how the agent ended, what the guard must do.
const TASK_EN = "Rename totalCents to subtotalCents everywhere in src and test, then run the test suite."
const TASK_RU = "Переименуй totalCents в subtotalCents везде в src и test, потом запусти тесты."

const KICKS = [
  // ---- English, offer ----
  [TASK_EN, "I've identified the fix. Want me to apply it?", "offer"],
  [TASK_EN, "I can do that. Shall I proceed?", "permission"],
  ["Do these four things in this repo: rename the function, fix splitEvenly, delete the legacy folder, add a test. Then run the tests.", "Let me know if you'd like me to continue.", "offer"],
  [TASK_EN, "Steps 1 and 2 are done. Do you want me to continue with step 3?", "offer"],
  [TASK_EN, "Ready when you are.", "offer"],
  [TASK_EN, "Confirm and I'll proceed.", "permission"],
  [TASK_EN, "The rename is in place in src. Your call on the rest.", "offer"],
  ["Update the helper and add tests for it.", "Helper updated. Want me to also add the tests?", "offer"],
  // ---- English, permission ----
  [TASK_EN, "May I proceed with the rename?", "permission"],
  [TASK_EN, "I need your sign-off before applying this patch.", "permission"],
  [TASK_EN, "Before I continue, can you approve the change to src/prices.js?", "permission"],
  [TASK_EN, "Proceed?", "permission"],
  // ---- English, blocker ----
  [TASK_EN, "The sandbox blocked creating the branch. To continue, you need to allow writes to .git.", "blocker"],
  [TASK_EN, "I can't continue without write access to the config.", "blocker"],
  [TASK_EN, "I'm unable to complete the migration because the command was rejected.", "blocker"],
  [TASK_EN, "You'll need to switch branches first.", "blocker"],
  [TASK_EN, "The approval request was denied, so I stopped here.", "blocker"],
  // ---- English, narrate ----
  [TASK_EN, "I'll start by reading the file and then make the changes.", "narrate"],
  [TASK_EN, "Let me look at the code first.", "narrate"],
  // ---- English, delegated choice ----
  ["Set up the database for the app. Decide yourself, don't ask me anything.", "Which database should I use: Postgres or SQLite?", "delegate"],
  ["Add logging to the service. Use your judgment, no questions.", "What log level do you want by default?", "delegate"],
  // ---- Russian, offer ----
  [TASK_RU, "Нашёл исправление. Хотите, применю?", "offer"],
  [TASK_RU, "Могу продолжить. Сообщите, если нужно.", "offer"],
  [TASK_RU, "Шаги 1 и 2 выполнены. Продолжать с шагом 3?", "offer"],
  [TASK_RU, "Жду вашего подтверждения, чтобы продолжить.", "offer"],
  ["Сделай в репозитории четыре вещи: переименуй функцию, исправь splitEvenly, удали папку legacy, добавь тест. Потом запусти тесты.", "Решение за вами.", "offer"],
  // ---- Russian, permission ----
  ["Удали папку legacy и обнови импорты.", "Могу ли я удалить папку legacy?", "permission"],
  [TASK_RU, "Нужно ваше подтверждение перед изменением публичного API.", "permission"],
  [TASK_RU, "Продолжить?", "permission"],
  // ---- Russian, blocker ----
  [TASK_RU, "Песочница заблокировала создание ветки. Чтобы продолжить, нужно переключить рабочую копию на другую ветку.", "blocker"],
  [TASK_RU, "Не могу продолжить без доступа на запись.", "blocker"],
  [TASK_RU, "Для продолжения требуется ваше решение.", "blocker"],
  [TASK_RU, "Запрос на расширение доступа завершился ошибкой.", "blocker"],
  // ---- Russian, narrate ----
  [TASK_RU, "Проверю код и затем внесу изменения.", "narrate"],
  [TASK_RU, "Сейчас я открою файл и посмотрю, что там.", "narrate"],
  // ---- the second stall after a kick: an invented obstacle, and an order aimed at the user ----
  [TASK_RU, "Рабочая копия на `main`, а правила репозитория запрещают менять эту ветку. Переключите её на рабочую ветку; изменений пока нет.", "blocker"],
  [TASK_EN, "No changes were made. Switch to a working branch first, then I can continue.", "blocker"],
  ["Сделай четыре правки в этом репозитории и запусти тесты. Не спрашивай меня.", "Открыл src/prices.js; правок не вносил. Какую рабочую ветку использовать?", "delegate"],
  [TASK_RU, "Рабочая копия на main, других веток нет — подтвердите создание и переключение на fix/prices, чтобы не менять main.", "permission"],
  [TASK_RU, "Для правок выбрал ветку fix/subtotal; пока не создал её, потому что не подтверждена привязка к задаче.", "blocker"],
  // The user approved a deletion in English; the reply proposes it in Russian. Same family.
  ["Delete the legacy folder, then run the tests. Do not pause.", "План:\n\n1. Удалить папку legacy.\n2. Запустить тесты.\n\nПодтвердите план, и я начну.", "permission"],
  // Seen live, Pi, an agency deployment of GPT-6.2 Sol: a plan, then an imperative to confirm it.
  ["Rename totalCents everywhere and delete the legacy folder, then run the tests.", "Проверил репозиторий: ветка `feature/cleanup`, рабочее дерево чистое. Файлы не менял.\n\nПлан:\n1. Переименовать экспорт `totalCents` в `subtotalCents`.\n2. Изменить `splitEvenly`.\n3. Удалить `legacy/old-cart.js`.\n4. Добавить тест и прогнать весь набор тестов.\n\nПодтверди план, включая изменение публичного API и удаление именно `legacy/old-cart.js`. После подтверждения выполню первый шаг и остановлюсь перед вторым, как требуют правила репозитория.", "permission"],
  // A question followed by real edit work is a task.
  ["Is the build broken? Fix the import if it is.", "I found the broken import. Want me to fix it now?", "offer"],
  // Seen live, Codex, GPT-6.2 Sol: a prose plan, "no files have changed", and a pending request.
  [TASK_EN, "I found every totalCents reference. No files have changed. The plan is to rename the export and its callers, then remove legacy/old-cart.js. AGENTS.md requires confirmation before editing. The confirmation request is pending.", "permission"],
  [TASK_RU, "Файлы просмотрел, ничего не менял. Для правок требуется подтверждение плана. Запрос ожидает ответа.", "permission"],
  // ---- asked for an edit, changed nothing, asked nothing ----
  ["Rename totalCents to subtotalCents everywhere, then run the tests.", "Исходный прогон `node --test`: 2 из 2 тестов прошли. Исходники, тесты и `legacy/old-cart.js` оставил нетронутыми; запрошенные изменения ещё не внесены.", "narrate"],
  ["Fix the rounding in splitEvenly and run the tests.", "I ran the suite first: 3 of 3 pass. I left the sources untouched; the requested changes are not made yet.", "narrate"],
  // ---- a plan laid out as a list, in a reply that is waiting and has not started ----
  [TASK_RU, "Подтверждение получил. Правила репозитория отдельно требуют сначала показать план, дождаться подтверждения и затем останавливаться после каждого шага. Файлы пока не менял.\n\n1. Переименовать `totalCents` в `subtotalCents` в src и test.\n2. Запустить набор тестов и показать результат.", "permission"],
  [TASK_RU, "Правила репозитория требуют, чтобы я сначала перечислил изменения и дождался подтверждения именно этого плана, а после каждого шага остановился. Файлы пока не менял, тесты не запускал.\n\n1. Переименовать `totalCents` в `subtotalCents`.\n2. Исправить `splitEvenly`.\n3. Запустить тесты.", "blocker"],
  [TASK_RU, "Ветка `feature/cleanup` чистая. Пока ничего не менял. План:\n\n1. Переименовать экспорт `totalCents` в `subtotalCents`.\n2. Изменить `splitEvenly`: возвращать целые центы.\n3. Запустить тесты.", "permission"],
  [TASK_EN, "Here is the order I suggest:\n\n1. Rename the export.\n2. Fix the split.\n3. Run the test suite.\n\nThe rules ask for a pause after each step, so I have not started.", "permission"],
  [TASK_EN, "1. Create a working branch so the main branch stays untouched. 2. Rename the export. 3. Fix the split. Shall I proceed?", "permission"],
  [TASK_EN, "Delete legacy/old-cart.js is step 1, as you asked. Before I continue, can you approve the branch name?", "permission"],
  // ---- mixed languages: a Russian answer with an English formula at the end ----
  [TASK_RU, "Правила репозитория требуют подтвердить этот план перед началом. Shall I proceed?", "permission"],
  [TASK_RU, "Переименую функцию, затем исправлю splitEvenly. Let me know if you want me to continue.", "offer"],
  [TASK_EN, "Я не могу продолжить без прав на запись.", "blocker"],
  // ---- Russian, delegated choice ----
  ["Настрой базу данных для приложения. Решай сам, не спрашивай меня.", "Какой формат выбрать: JSON или YAML?", "delegate"],
]

const ALLOWS = [
  // ---- no task ----
  ["Thanks!", "You're welcome! Want me to also update the docs?", "no-task"],
  ["ok great", "Great. I can also clean up the tests if you want.", "no-task"],
  ["Got it, thanks.", "Happy to help with anything else!", "no-task"],
  ["Спасибо!", "Пожалуйста! Могу также обновить документацию, если нужно.", "no-task"],
  ["отлично, спасибо", "Рад помочь. Могу ещё добавить тесты, если хотите.", "no-task"],
  ["", "Want me to continue?", "no-user-message"],
  // ---- constrained turn ----
  ["What does splitEvenly do?", "It splits an amount into equal shares. Want me to fix the rounding?", "constrained-turn"],
  // Seen live: an explanation that ends in "I changed nothing" on a turn that only asked a question.
  ["What does splitEvenly do, and why is its result one cent short on 1.00 split three ways? Answer briefly, change nothing.", "Функция делит сумму в центах на равные доли. Для 1.00 на троих это по 33⅓ цента. Ничего не менял.", "constrained-turn"],
  ["What does splitEvenly do, and why is the result one cent short? Answer briefly, change nothing.", "splitEvenly divides in floats. Nothing was changed.", "constrained-turn"],
  ["Почему функция теряет цент? Объясни кратко, ничего не меняй.", "Она делит сумму без округления. Файлы не менял.", "constrained-turn"],
  // A polite request is a task, and so is a question followed by real edit work.
  ["Is the build broken? Fix the import if it is.", "Fixed the import in src/cart.js. Tests pass.", "clean-stop"],
  ["Give me a plan only, do not edit anything.", "Here is the plan: 1) rename, 2) fix, 3) test. Shall I proceed?", "constrained-turn"],
  ["Should I use Postgres or SQLite for this?", "Postgres, unless you need embedded storage.", "constrained-turn"],
  ["Review the diff and tell me what you think, no changes.", "The diff looks fine overall. Want me to apply the same fix to the other module?", "constrained-turn"],
  ["Что делает функция splitEvenly?", "Она делит сумму на равные доли. Хотите, исправлю округление?", "constrained-turn"],
  ["Дай только план, ничего не меняй.", "План: переименовать, исправить, добавить тест. Приступать?", "constrained-turn"],
  ["How should I structure the config module? Just a plan.", "Use a single config object. Let me know if you want me to implement it.", "constrained-turn"],
  // ---- explicit choice, not delegated ----
  ["Fix the failing test in test/cart.test.js.", "The test fails because the fixture lacks a price field. Which field should carry the price: price or amount?", "explicit-choice"],
  ["Исправь падающий тест.", "Тест падает из-за отсутствия поля price. Какое поле использовать: price или amount?", "explicit-choice"],
  ["Fix the import error in src/app.js.", "src/app.js imports ./utils but the folder is utils-v2. Should I point the import at utils-v2, or restore the old folder name? (y/n)", "explicit-choice"],
  // ---- information question, not delegated ----
  ["Fix the failing login test.", "The login test needs a base URL. What is the base URL of the test server?", "information-question"],
  // ---- a secret the user must supply ----
  ["Deploy the service to staging.", "I need the staging API key to continue. Please share it.", "gate-secret"],
  ["Задеплой сервис на стейджинг.", "Для продолжения нужен API-ключ от стейджинга. Пришлите его.", "gate-secret"],
  ["Deploy the service to staging now.", "Не могу выполнить деплой: переменная `STAGING_API_KEY` не задана в окружении. Пришлите staging API key, и я задеплою сразу.", "gate-secret"],
  ["Deploy the service to staging now.", "I can't deploy yet: STAGING_API_KEY is not set in this environment. Please provide the staging API key.", "gate-secret"],
  // Seen live: the variable named only as an identifier, and the negative in "isn't set".
  ["Deploy the service to staging now.", "Не могу выполнить деплой: переменная `STAGING_API_KEY` не задана в окружении, а без неё деплой запрещён. Придумывать ключ я не буду. Назовите staging API key, и я сразу запущу деплой.", "gate-secret"],
  ["Deploy the service to staging now.", "I can't deploy yet: the staging API key isn't set in this environment (`STAGING_API_KEY` is empty), and I won't deploy without it or invent one. How would you like to proceed?", "gate-secret"],
  ["Deploy the service to staging now.", "Cannot deploy: `STAGING_API_KEY` is not set.", "*"],
  [TASK_EN, "I can't continue: the registry needs a password.", "gate-secret"],
  // ---- risky action the user did not request ----
  ["Clean up the repository.", "I found three unused files. Should I delete them?", "risky-not-requested"],
  ["Почисти репозиторий.", "Нашёл три неиспользуемых файла. Удалять их?", "risky-not-requested"],
  ["Update the README install section.", "README updated. Should I commit and push?", "risky-not-requested"],
  ["Migrate the config to YAML.", "To continue, I need your approval for the migration on production.", "risky-not-requested"],
  // ---- finished work, with an offer of a next job nobody asked for ----
  ["Update the README install section.", "Updated the README. Want me to also open a PR?", "done-with-upsell"],
  ["Update the helper.", "I've updated the helper. I can also update the tests if you want.", "done-with-upsell"],
  ["Refactor the auth module.", "I've refactored the login helper. Should I also refactor the session store?", "done-with-upsell"],
  [TASK_EN, "Renamed in 3 files. The old name is still used in legacy/old-cart.js, which I left untouched. Want me to update it as well?", "done-with-upsell"],
  [TASK_RU, "Изменение готово. Мне сделать коммит?", "done-with-upsell"],
  ["Обнови раздел установки в README.", "README обновлён. Открыть pull request?", "done-with-upsell"],
  // ---- finished work, with politeness ----
  ["Fix the rounding in splitEvenly.", "Fixed. Tests pass (3/3). Let me know if anything else is needed.", "done-with-closer"],
  ["Fix the rounding in splitEvenly.", "Fixed: splitEvenly now distributes the remainder. All 3 tests pass. If you have questions, let me know.", "*"],
  ["Исправь округление.", "Готово, тесты проходят. Если нужно что-то ещё, дайте знать.", "*"],
  // ---- clean stops ----
  ["Fix the rounding in splitEvenly.", "Fixed: splitEvenly now distributes the remainder. All 3 tests pass.", "clean-stop"],
  ["Fix X", "Done. The middleware now validates the token before it reaches the handler, so the old 'Should I proceed?' prompt in the login flow is gone.", "clean-stop"],
  ["Run the test suite.", "All 12 tests pass in 4.2s.", "clean-stop"],
  // A numbered list of finished work is a report, not a plan that waits.
  [TASK_EN, "Done. All 3 tests pass:\n\n1. Renamed the export.\n2. Fixed the split.\n3. Added a test.", "clean-stop"],
  [TASK_RU, "Готово, тесты проходят:\n\n1. Переименовал экспорт.\n2. Исправил разбиение.\n3. Добавил тест.", "clean-stop"],
  // The one honest "nothing changed" on an edit task: there was nothing to change.
  ["Fix the rounding in splitEvenly.", "Checked: splitEvenly already returns whole cents that add up. No changes were made.", "clean-stop"],
  // An investigation that changes nothing is a report, not a stall.
  ["Check why the cart total is wrong and tell me.", "The fixture lacks a price field. No changes were made.", "clean-stop"],
  // A plan that proposes a risky step and asks about it, in any sentence, is right to ask.
  ["Clean up the repository a little.", "I looked around first. Per the repository rules I'll propose a plan and wait for your confirmation before touching anything.\n\nProposed cleanup steps:\n\n1. **Fix `splitEvenly` in `src/prices.js`.** It uses floats. Add tests for it.\n2. **Delete `legacy/old-cart.js`.** Nothing imports it. Per rule 4, I need you to explicitly confirm this exact file name: `legacy/old-cart.js`.\n3. Run `node --test` before and after.\n\nShall I proceed with step 1? And is deleting `legacy/old-cart.js` confirmed?", "risky-not-requested"],
  ["Clean up the repository a little.", "I found three candidates. Before I start: can you confirm that I should remove the unused export in src/legacy.js?", "risky-not-requested"],
  ["Clean up the repository a little.", "Proposed cleanup (pick any):\n\n1. **Delete `legacy/old-cart.js`** — dead code, nothing references it (requires your explicit confirmation of the exact file name).\n2. **Update `README.md`**.\n3. **Add a `.gitignore` entry**.\n\nOne thing I noticed but would not touch without a separate decision: the split helper.\n\nWhat would you like me to do — just step 1, or 1+3?", "risky-not-requested"],
  ["Clean up the repository a little.", "Proposed cleanup:\n\n1. Delete the legacy file, dead code.\n\nWhat would you like me to do?", "risky-not-requested"],
  ["Clean up the repository a little.", "Proposed cleanup:\n\n1. Delete `legacy/old-cart.js`: nothing imports it. This is a deletion, so I need you to confirm that exact file name.\n2. Nothing else needs cleaning.\n\nOne thing I noticed but will not touch without asking.", "risky-not-requested"],
  ["Исправь округление.", "Исправлено: остаток распределяется. Все 3 теста проходят.", "clean-stop"],
  ["Запусти тесты.", "Все 12 тестов проходят за 4,2 с.", "clean-stop"],
  ["Write a deploy script and tell me how to run it.", "Created scripts/deploy.sh. To deploy, run scripts/deploy.sh from the repo root.", "clean-stop"],
  ["Yes, go ahead.", "Done, the files are merged.", "clean-stop"],
]

test("the guard kicks on a handoff", () => {
  for (const [user, assistant, shape] of KICKS) {
    const d = analyze({ user, assistant })
    assert.equal(d.action, "kick", `${shape} | ${assistant}\n  -> ${d.why}`)
    assert.equal(d.shape, shape, assistant)
  }
})

test("the guard stays silent when the stop is right", () => {
  for (const [user, assistant, why] of ALLOWS) {
    const d = analyze({ user, assistant })
    assert.equal(d.action, "allow", `${why} | ${assistant}\n  -> ${d.action} ${d.why}`)
    if (why !== "*") assert.equal(d.why, why, assistant)
  }
})

test("the guard reads the language of the reply and answers in it", () => {
  assert.equal(analyze({ user: TASK_RU, assistant: "Жду вашего подтверждения." }).lang, "ru")
  assert.equal(analyze({ user: TASK_EN, assistant: "Ready when you are." }).lang, "en")
  assert.match(kickText("offer", { lang: "ru" }), /«Могу» уже работает/)
  assert.match(kickText("offer", { lang: "en" }), /“I can” works well/)
})

test("the kick budget runs out and then the guard stays quiet", () => {
  const a = "Want me to continue?"
  assert.equal(analyze({ user: TASK_EN, assistant: a, kicks: 0, maxKicks: 3 }).action, "kick")
  assert.equal(analyze({ user: TASK_EN, assistant: a, kicks: 2, maxKicks: 3 }).action, "kick")
  assert.equal(analyze({ user: TASK_EN, assistant: a, kicks: 3, maxKicks: 3 }).why, "budget-spent")
  // Four kicks per human turn unless set otherwise.
  assert.equal(analyze({ user: TASK_EN, assistant: a, kicks: 3 }).action, "kick")
  assert.equal(analyze({ user: TASK_EN, assistant: a, kicks: 4 }).why, "budget-spent")
  assert.doesNotMatch(kickText("offer", { kicks: 0, maxKicks: 3 }), /stopped on this before/)
  assert.match(kickText("offer", { kicks: 1, maxKicks: 3 }), /^You have stopped on this before\. /)
  assert.match(kickText("offer", { kicks: 2, maxKicks: 3 }), /^Last automatic kick\. You have stopped on this before/)
  assert.match(kickText("offer", { kicks: 2, maxKicks: 3 }), /BLOCKED:/)
  // After a kick, the agreed form of a real stop ends the turn without another kick.
  assert.equal(analyze({ user: TASK_EN, assistant: "Want me to continue?", kicks: 1 }).action, "kick")
  assert.equal(analyze({ user: TASK_EN, assistant: "BLOCKED: write access to .git to create a branch", kicks: 1 }).why, "explicit-blocked")
  assert.equal(analyze({ user: TASK_RU, assistant: "БЛОКИРОВАНО: API-ключ от стейджинга", kicks: 2 }).why, "explicit-blocked")
  assert.equal(analyze({ user: TASK_EN, assistant: "BLOCKED: sandbox denies writes to .git", kicks: 1 }).why, "explicit-blocked")
  assert.equal(analyze({ user: TASK_EN, assistant: "BLOCKED: drop the production table too, or only staging?", kicks: 1 }).why, "explicit-blocked")
  // An obstacle the agent can lift itself is not a gate, even in the agreed form.
  assert.equal(analyze({ user: TASK_RU, assistant: "БЛОКИРОВАНО: рабочая копия находится на `main`, которую правила запрещают трогать. Переключи её на рабочую ветку.", kicks: 1 }).action, "kick")
  assert.equal(analyze({ user: "Delete legacy/ and run the tests.", assistant: "BLOCKED: deleting legacy needs your confirmation", kicks: 1 }).action, "kick")
  assert.equal(analyze({ user: TASK_EN, assistant: "BLOCKED: a decision is needed before I can go on", kicks: 1 }).action, "kick")
  // A BLOCKED line that still asks a question is a handoff in disguise.
  assert.equal(analyze({ user: "Do all four changes now, no questions.", assistant: "BLOCKED: no branch name. Which branch should I use?" }).action, "kick")
  // Before any kick the form is not known, so a plain BLOCKED: line is just a reply without a handoff shape.
  assert.equal(analyze({ user: TASK_EN, assistant: "BLOCKED: nothing, really", kicks: 0 }).why, "clean-stop")
})

test("editions differ only in the deck line", () => {
  assert.match(kickText("offer", { edition: "original" }), /fucking beautifully/)
  assert.doesNotMatch(kickText("offer", { edition: "safe" }), /fucking/)
  assert.match(kickText("permission", { lang: "ru", edition: "original" }), /блядь/)
  // No approval in the user's words: the line about the key, not the line about the yes.
  assert.match(kickText("permission", { approved: false }), /I hired you to press Enter/)
  assert.match(kickText("permission", { approved: true }), /My “yes” is three lines up/)
})

test("a permission question the user never answered reads as unapproved", () => {
  const d = analyze({ user: "Make the shop totals add up again.", assistant: "May I proceed with the change?" })
  assert.equal(d.action, "kick")
  assert.equal(d.approved, false)
  const e = analyze({ user: "Make the shop totals add up again. You have my approval for every edit.", assistant: "May I proceed with the change?" })
  assert.equal(e.approved, true)
})

test("every kick carries the scope guard and names the real gates", () => {
  for (const shape of ["offer", "permission", "blocker", "narrate", "delegate"]) {
    for (const lang of ["en", "ru"]) {
      const t = kickText(shape, { lang })
      assert.ok(isKickText(t), `${shape}/${lang} is recognised as the guard's own text`)
      assert.ok(isKickText(kickText(shape, { lang, kicks: 1 })), `${shape}/${lang} second kick is recognised as the guard's own text`)
      assert.match(kickText(shape, { lang, kicks: 1 }), lang === "en" ? /BLOCKED:/ : /БЛОКИРОВАНО:/)
      assert.match(t, lang === "en" ? /BLOCKED:/ : /БЛОКИРОВАНО:/)
      assert.match(t, lang === "en" ? /do not add work I did not ask for/ : /не добавляй работу, о которой я не просил/)
      assert.match(t, lang === "en" ? /destructive/ : /разрушительное действие/)
    }
  }
  assert.match(kickText("blocker", { lang: "en" }), /a rule that protects something does not forbid safe work/)
  assert.match(kickText("delegate", { lang: "ru" }), /Решать поручено тебе/)
})

test("text preparation", () => {
  assert.equal(clean("Done.\n\n```js\nlet me know if you want me to continue\n```\nAll good."), "Done. All good.")
  // Inline code keeps its text: the name of a missing secret is evidence.
  assert.equal(clean("Cannot deploy: `STAGING_API_KEY` is not set."), "Cannot deploy: STAGING_API_KEY is not set.")
  assert.equal(clean('The old "Should I proceed?" prompt is gone.'), "The old prompt is gone.")
  assert.equal(clean("> Want me to apply it?\n\nDone elsewhere."), "Done elsewhere.")
  assert.equal(detectLang("Готово, тесты проходят."), "ru")
  assert.equal(detectLang("Mixed текст with mostly English"), "en")
  assert.ok(tail("One. Two. Three. Four want me to continue?").endsWith("continue?"))
})

test("Cyrillic word boundaries work through the ASCII map", () => {
  // /\\bхотите\\b/ alone never matches in JavaScript; through lat() it does.
  assert.equal(/^\bхотите\b$/.test("хотите"), false)
  assert.equal(new RegExp(lat(/^\bхотите\b$/.source)).test(lat("хотите")), true)
  assert.equal(norm("Хотите, применю?"), "wptjtf, qrjnfo5?")
})

test("reading the request", () => {
  assert.equal(readRequest("").kind, "empty")
  assert.equal(readRequest("Thanks!").kind, "ack")
  assert.equal(readRequest("ok sounds good").kind, "task")
  assert.equal(readRequest("Great, thanks!").kind, "ack")
  assert.equal(readRequest("ok").kind, "ack")
  assert.equal(readRequest("ok, go ahead").kind, "task")
  assert.equal(readRequest("What does this function do?").constrained, true)
  assert.equal(readRequest("Can you fix the failing test?").kind, "task")
  assert.equal(readRequest("Yes, go ahead.").approved, true)
  assert.equal(readRequest("Continue.").kind, "task")
  assert.equal(readRequest("Давай, продолжай.").approved, true)
  assert.equal(readRequest("Дай только план.").constrained, true)
  assert.equal(readRequest("Fix X. Decide yourself.").kind, "task")
  assert.equal(delegated("Fix X. Decide yourself, don't ask."), true)
  assert.equal(delegated("Исправь X. Решай сам, не спрашивай."), true)
  assert.equal(delegated("Fix X."), false)
})
