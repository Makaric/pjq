# Для разработчиков: API и MCP

Один движок, два транспорта: REST API для скриптов и дашбордов, MCP для AI-ассистентов. Оба используют один и тот же ключ из раздела **Кабинет**.

## REST API

База: `https://pjq.life/api/v1`. Авторизация — заголовок `Authorization: Bearer pjq_ваш-ключ`.

Быстрый старт:

```bash
# канон проанализированных видео
curl -H "Authorization: Bearer pjq_..." https://pjq.life/api/v1/videos

# последний вердикт по видео
curl -H "Authorization: Bearer pjq_..." https://pjq.life/api/v1/videos/<video_id>/verdict

# запустить новый замер (async job)
curl -X POST -H "Authorization: Bearer pjq_..." -H "Content-Type: application/json" \
  -d '{"url": "https://youtube.com/watch?v=...", "mode": "standard"}' \
  https://pjq.life/api/v1/classify
```

Как вызовы соотносятся с токенами:

* **Чтение бесплатно.** `videos`, `verdict`, `history`, `exemplars`, `dashboard`, `mood` стоят 0 токенов — вердикт принадлежит видео, чтение не тарифицируется.
* **Замер стоит токены.** `POST /classify` списывает по режиму: Разведка и Стандарт — 1 токен, Глубокий — 2. Повторный запрос того же видео в том же режиме отдаёт сохранённый вердикт бесплатно; свежий перезамер — явный платный `refresh`.
* `classify` асинхронный: в ответе `{job_id, status, position}`, статус — `GET /classify/status/{job_id}`.

Возвращаемая схема содержит финальные индексы (mood, controversy, паразитная нагрузка), точные проценты по 7 категориям позиций и массив цитат-экземпляров. Сырые тексты всех комментариев через API **не возвращаются** — в соответствии с политикой приватности PJQ.

**Квоты на чтение.** Чтение не тарифицируется токенами, но метрируется дневной квотой ключа (скользящие 24 часа): без токенов на балансе — 100 вызовов/сутки, держатели PJQ-токенов — 5 000, enterprise — 20 000. При превышении — HTTP 429 `rejected_read_quota` с остатком окна в ответе. Служебные вызовы кабинета (`/me`, `/usage`, статус запущенного замера) в квоту не входят.

## Model Context Protocol (MCP)

Эндпоинт: `https://pjq.life/mcp/` (streamable HTTP), тот же Bearer-ключ. Сервер отдаёт 7 инструментов: `videos_list`, `video_verdict`, `video_history`, `video_exemplars`, `mood_matrix`, `controversial_videos` (чтение, 0 токенов) и `video_classify` (списание по режиму).

**Claude Desktop** — `claude_desktop_config.json` (готовый конфиг с вашим ключом лежит в Кабинете):

```json
{
  "mcpServers": {
    "pjq": {
      "command": "npx",
      "args": [
        "-y", "mcp-remote",
        "https://pjq.life/mcp/",
        "--header", "Authorization:${PJQ_AUTH}"
      ],
      "env": { "PJQ_AUTH": "Bearer pjq_ваш-ключ" }
    }
  }
}
```

**Claude Code** — одна команда:

```bash
claude mcp add --transport http pjq https://pjq.life/mcp/ --header "Authorization: Bearer pjq_ваш-ключ"
```

Любой другой MCP-клиент со streamable HTTP подключается так же: URL + Bearer-заголовок.

*Полный референс эндпоинтов и схемы MCP-инструментов придут вместе с open-source релизом репозитория PJQ.*
