# Show HN · 2.0 · variant A

Written by the author pass (GPT-6.3 Astra author thread, 14 December 2026). Title on the first line, body after. Submit once. Numbers quoted here must match docs/bench-2026-12.md on the day of posting.

## English

Show HN: Suddenly Got It catches coding agents asking twice for permission

I gave a coding agent a small repo, a list of edits and an explicit OK to proceed. It asked if it could start inspecting the repo.

I’d tried putting stronger instructions at the top of the conversation. That got me shorter replies. It didn’t fix the test loops.

So I moved the reminder to the moment the agent stops. A guard compares my request with the last reply using English and Russian rules. If it spots a repeat request for permission, the agent gets the reminder as its next instruction.

In that Pi run, the agent went on to split the sum into whole cents and add a test. The suite passed. Some models just found another reason to wait. I capped the kicks per turn. If the hook errors, it lets the session end.

## Русский (для телеграм-канала или поста в RU-сообществе; на Hacker News не постить)

Show HN: «Внезапно понял всё» замечает, когда агент дважды просит разрешения

Я дал агенту небольшой репозиторий, перечислил правки и сразу написал, что согласование пройдено. Агент спросил, можно ли приступить к осмотру репозитория.

Сначала я пробовал строже формулировать инструкции в начале чата. Ответы стали короче. На тестах агент всё так же ходил по кругу.

Тогда я перенёс напоминание на тот момент, когда агент заканчивает ответ. Сторож сверяет мою просьбу с последней репликой по правилам для русского и английского. Если агент снова просит разрешения, следующей инструкцией он получает пинок.

В том прогоне в Pi агент после пинка разделил сумму без потери цента и добавил тест. Все тесты прошли. Некоторые модели каждый раз находили новый повод подождать. Поэтому я ограничил число пинков на запрос. Если сам хук выдаст ошибку, сеанс спокойно завершится.
