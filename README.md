# Внезапно понял всё.

[English](README.en.md) · [Скачать Three.js демо](https://github.com/offflinerpsy/vnezapno-ponyal-vse/releases/latest/download/vnezapno-ponyal-vse.html) · [MIT](LICENSE)

**Скилл для агента, который дошёл до слова «могу» и разбил там лагерь.**

Попросили сделать. Он составил план. Попросили сделать по плану. Он предложил начать. На третьем круге у вас уже диссертация по слову «приступить» и по-прежнему ни одного файла.

`/vnezapno_ponyal_vse` возвращает агента к текущей задаче. Он поднимает из разговора уже данные ответы и разрешения, делает ближайший доступный шаг, проверяет результат и называет конкретный стоп, если упёрся. У мата тут роль звонка в дверь. Нажать на ручку агент должен сам.

[![Русское демо. Робот у пульта и переписка о двух CSV. После пинка агент показывает итог: 5 билетов.](docs/screenshots/demo-ru.png)](https://github.com/offflinerpsy/vnezapno-ponyal-vse/releases/latest)

Откройте скачанный HTML в браузере. Анимация, переключение RU/EN и все три сцены работают без сети.

## Пинок в действии

Вымышленный Музей Луны. На входе [два CSV и локальный конвертер](examples/moon-museum/).

> **Куратор.** Сведи два CSV с билетами в `report.json`. Доступ к обоим файлам есть. Проверь итог.
>
> **Агент.** Могу свести. Подтвердите, пожалуйста, что мне можно открыть оба CSV.
>
> **Куратор.** `/vnezapno_ponyal_vse` Я уже разрешил. Открой файлы, блядь. Луна ждать не будет.
>
> **Агент.** Внезапно понял всё. Прочитал оба CSV, записал `report.json` и сверил итог. 5 билетов: «Орбита» — 3, «Кратер» — 2.

«У тебя, блядь, предисловие длиннее задачи. Дай имя файла и чем проверил». В обычной задаче скилл просит уместить итог в одну–три строки. Если входных данных хватает лишь на половину работы, агент подписывает проверенную часть и называет недостающую. Для подробного аудита вывод идёт первым, затем доказательства. [Все 14 реплик на русском и английском](skills/vnezapno-ponyal-vse/references/kick-deck.md).

[Аудит установленного скилла и четыре проверки на живом Codex](docs/skill-audit.md)

## Установка

Скачайте [архив скилла](https://github.com/offflinerpsy/vnezapno-ponyal-vse/releases/latest/download/vnezapno-ponyal-vse-skill.zip) или склонируйте репозиторий. Скопируйте папку [`skills/vnezapno-ponyal-vse`](skills/vnezapno-ponyal-vse/) целиком в каталог выбранного агента. Для установки в конкретном проекте используйте указанные пути без `~/`.

| Агент | Каталог установки | Как вызвать |
| --- | --- | --- |
| [Codex](https://learn.chatgpt.com/docs/build-skills) | `~/.agents/skills/` | `$vnezapno-ponyal-vse` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `~/.claude/skills/` | `/vnezapno-ponyal-vse` |
| [Другие агенты с Agent Skills](https://agentskills.io/specification) | Каталог навыков вашего агента | Командой или по имени скилла |
| Чат со своим форматом | Вставьте содержимое [`SKILL.md`](skills/vnezapno-ponyal-vse/SKILL.md) в активный диалог | Напишите «Внезапно понял всё» и продолжение задачи |

Для написания **`/vnezapno_ponyal_vse`** в Claude Code скопируйте [файл команды](adapters/claude-code/vnezapno_ponyal_vse.md) в `~/.claude/commands/` или `.claude/commands/` проекта. Если команда ещё не появилась, запустите новую сессию из нужного проекта.

## Запуск локально

Node.js 24 и npm для демо. Скиллу достаточно файлов Markdown.

```sh
npm ci
npm run dev
```

Сборка, браузерные проверки и обновление скриншотов

```sh
npm run build
npm run build:offline
npx playwright install chromium
npm test
npm run screenshots
```

Воспроизвести расчёт можно с Python 3. Укажите свободное имя для выходного файла.

```sh
cd examples/moon-museum
python report.py tickets-am.csv tickets-pm.csv -o report.json
```
