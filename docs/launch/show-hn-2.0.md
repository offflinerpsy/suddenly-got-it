# Show HN · 2.0 · variant B

Written by the author pass (GPT-6.3 Astra author thread, 14 December 2026). Title on the first line, body after. Submit once. Numbers quoted here must match docs/bench-2026-12.md on the day of posting.

## English

Show HN: A stop hook for coding agents that end a turn with “I’ll do it now”

Could I leave my desk after asking Codex to edit a repo and run the tests? I tried the same job with and without a stop hook.

The repo asked for a confirmed plan before edits. On a plain request, some runs finished with the hook on. None finished with it off. When I put approval in the prompt, the agent finished either way. It’s a small test on a small repo.

I also tried a plan-only request and a separate task with a missing secret. The hook stayed quiet in both cases.

The hook checks the last exchange against a set of rules without calling a model. It limits continuations per request and lets the session end on error.

## Русский (для телеграм-канала или поста в RU-сообществе; на Hacker News не постить)

Show HN: Хук для агентов, которые заканчивают работу словами «Сейчас сделаю»

Мне хотелось понять, можно ли отойти от компьютера, поручив агенту внести правки и запустить тесты. Я дал Codex одну и ту же задачу с хуком остановки и без него.

По правилам репозитория перед правками нужно было согласовать план. Когда я просто описал задачу, с хуком агент в части прогонов довёл дело до конца. Без хука он остановился во всех прогонах. Когда я сразу вписал согласие в запрос, агент справился в обоих случаях. Выборка маленькая, репозиторий тоже.

Я ещё проверил, что будет, если попросить только план или не дать нужный секрет. В обоих случаях сторож промолчал.

Сторож решает, когда дать пинок, по правилам. Для этого ему не нужно вызывать модель. Число пинков на запрос ограничено. При ошибке хук не мешает завершить сеанс.
