# Nova Poshta Telegram Bot

Production-ready Telegram-бот для внутренней группы. Принимает текстовый заказ, создает ТТН в Новой Почте и возвращает номер прямо в чат.

- **Стек:** Node.js 20 · TypeScript · grammY · PostgreSQL · Prisma · Docker
- **Команды:** `/start`, `/help`, `/ttn`, `/last`, `/status <номер>`
- **Безопасность:** whitelist `user_id`, опциональный `chat_id`, rate-limit, env-only секреты, redaction в логах
- **Reliability:** валидация полей, нормализация телефона, защита от дублей, логирование всех запросов NP в БД
- **Test mode:** `NOVA_POSHTA_MOCK=true` — бот работает без реального NP-аккаунта, возвращает фейковые ТТН

---

## Формат заказа

```
/ttn
Имя: Иван Петров
Телефон: 0991234567
Город: Одесса
Отделение: 5
Товар: Stanley 1.2L White
Цена: 2500
Вес: 1
Оплата: получатель
Наложка: да
```

| Поле       | Допустимые значения                                                  |
|------------|----------------------------------------------------------------------|
| Имя        | произвольная строка (минимум имя + фамилия)                          |
| Телефон    | `0XXXXXXXXX`, `380XXXXXXXXX`, `+380XXXXXXXXX` — нормализуется автоматически |
| Город      | название из справочника НП (`Одеса`, `Київ`, `Львів`)                 |
| Отделение  | номер отделения, например `5` или `№5`                               |
| Товар      | описание груза                                                        |
| Цена       | целое число гривень                                                   |
| Вес        | кг, можно дробное: `1`, `0.5`, `1,2`                                 |
| Оплата     | `отправитель` или `получатель`                                       |
| Наложка    | `да` / `нет` (`так` / `ні`)                                          |

Если поле пропущено или невалидно — бот ответит, **что именно** исправить.

---

## Деплой с телефона через Railway (рекомендовано)

[Railway](https://railway.com) — облако, которое разворачивает Docker-приложения прямо из GitHub. Всё настраивается с телефона в браузере, бесплатный тестовый кредит хватает на старт, потом ~5$/мес.

### Шаг 1. Подготовить GitHub-репозиторий

Этот код уже в репозитории. Если ещё не сделал — смерджи ветку `claude/telegram-novaposhta-bot-YhX85` в `main` через интерфейс GitHub с телефона.

### Шаг 2. Создать Telegram-бота и узнать свой ID

С телефона в Telegram:
- [@BotFather](https://t.me/BotFather) → `/newbot` → имя → username → скопируй **токен**
- [@BotFather](https://t.me/BotFather) → `/mybots` → выбери бота → **Bot Settings** → **Group Privacy** → **Turn off**
- [@userinfobot](https://t.me/userinfobot) → Start → запомни своё **User ID**

### Шаг 3. Развернуть на Railway

С телефона в браузере:
1. https://railway.com → **Login with GitHub** → авторизуй
2. **New Project** → **Deploy from GitHub repo** → выбери `Sofiya-Dulik`
3. В проекте: **+ Create** → **Database** → **Add PostgreSQL**
4. Открой сервис бота (тот, что собирается из Dockerfile) → вкладка **Variables** → **Raw Editor** → вставь:

```
TELEGRAM_BOT_TOKEN=<токен_от_BotFather>
ALLOWED_USER_IDS=<твой_user_id_от_userinfobot>
ALLOWED_CHAT_ID=
NOVA_POSHTA_API_KEY=test_mock_key_not_used_yet
NOVA_POSHTA_API_URL=https://api.novaposhta.ua/v2.0/json/
NOVA_POSHTA_MOCK=true
NP_SENDER_REF=00000000-0000-0000-0000-000000000001
NP_SENDER_CONTACT_REF=00000000-0000-0000-0000-000000000002
NP_SENDER_CITY_REF=00000000-0000-0000-0000-000000000003
NP_SENDER_WAREHOUSE_REF=00000000-0000-0000-0000-000000000004
NP_SENDER_PHONE=380991112233
DATABASE_URL=${{Postgres.DATABASE_URL}}
LOG_LEVEL=info
NODE_ENV=production
RATE_LIMIT_PER_MINUTE=10
```

5. **Deploy** → дождись зелёного статуса (2-5 минут)
6. **Logs** → должно быть `Bot is up and polling` и `NovaPoshtaClient running in MOCK mode`

### Шаг 4. Тест

В Telegram:
- Напиши боту в личку `/start` → должен ответить
- Добавь бота в свою группу
- Отправь в группу пример `/ttn` (см. формат выше) → бот ответит **«✅ ТТН создана (TEST / MOCK)»** с фейковым номером
- `/last` → история тестовых ТТН в БД
- `/status <номер>` → фейковый статус

### Шаг 5. Переключение на боевой режим

Когда зарегистрируешься в [Новой Почте](https://novaposhta.ua) и получишь данные отправителя:
1. В Railway → **Variables** замени:
   - `NOVA_POSHTA_MOCK=false`
   - `NOVA_POSHTA_API_KEY=<настоящий_ключ>`
   - `NP_SENDER_REF`, `NP_SENDER_CONTACT_REF`, `NP_SENDER_CITY_REF`, `NP_SENDER_WAREHOUSE_REF`, `NP_SENDER_PHONE` — настоящие UUID отправителя
2. Railway автоматически передеплоит сервис
3. Теперь `/ttn` создаёт **настоящие** ТТН

Где найти sender-данные — см. ниже в разделе **«5. Указать данные отправителя»**.

---

## Альтернатива: запуск локально или на VPS

### 1. Создать Telegram-бота через BotFather

1. Открой [@BotFather](https://t.me/BotFather) в Telegram.
2. Команда `/newbot`, придумай имя и `@username`.
3. Скопируй токен — это `TELEGRAM_BOT_TOKEN`.
4. У того же BotFather выключи **Group Privacy**, чтобы бот видел сообщения в группе:
   `/mybots` → выбери бота → **Bot Settings** → **Group Privacy** → **Turn off**.

### 2. Добавить бота в группу и дать права читать сообщения

1. В Telegram-группе: **Add members** → найди бота по `@username` → добавь.
2. **Promote to admin** (необязательно, но удобно — иначе бот не сможет видеть все сообщения, если Group Privacy on).
3. Из шага 1 Group Privacy уже должен быть **выключен** — иначе grammY будет получать только команды.

### 3. Узнать `chat_id` группы

Самый простой способ:
1. Добавь в группу [@RawDataBot](https://t.me/RawDataBot) (или любой аналог).
2. В JSON ищи `"chat":{"id":-1001234567890,...}`.
3. Это число (с минусом) — твой `ALLOWED_CHAT_ID`. После — удали `RawDataBot` из группы.

Чтобы узнать собственный `user_id` для `ALLOWED_USER_IDS` — напиши [@userinfobot](https://t.me/userinfobot).

### 4. Получить API-ключ Новой Почты

1. Зайди в [личный кабинет НП](https://new.novaposhta.ua/dashboard/settings/developers).
2. Раздел **Налаштування → Безпека → Ключі API** → создай ключ.
3. Скопируй ключ в `NOVA_POSHTA_API_KEY`.

### 5. Указать данные отправителя

Нужны 4 UUID-референса и телефон. Получить их можно так:

```bash
# Найти CityRef своего города
curl -s -X POST https://api.novaposhta.ua/v2.0/json/ \
  -H "Content-Type: application/json" \
  -d '{"apiKey":"YOUR_KEY","modelName":"Address","calledMethod":"getCities","methodProperties":{"FindByString":"Київ"}}' \
  | jq '.data[] | {Ref, Description}'

# Найти Counterparty (отправителя)
curl -s -X POST https://api.novaposhta.ua/v2.0/json/ \
  -H "Content-Type: application/json" \
  -d '{"apiKey":"YOUR_KEY","modelName":"Counterparty","calledMethod":"getCounterparties","methodProperties":{"CounterpartyProperty":"Sender"}}' \
  | jq '.data[] | {Ref, Description}'

# Получить ContactPerson отправителя
curl -s -X POST https://api.novaposhta.ua/v2.0/json/ \
  -H "Content-Type: application/json" \
  -d '{"apiKey":"YOUR_KEY","modelName":"Counterparty","calledMethod":"getCounterpartyContactPersons","methodProperties":{"Ref":"YOUR_COUNTERPARTY_REF"}}' \
  | jq '.data[] | {Ref, FirstName, LastName, Phones}'

# Найти ваше отделение-отправителя
curl -s -X POST https://api.novaposhta.ua/v2.0/json/ \
  -H "Content-Type: application/json" \
  -d '{"apiKey":"YOUR_KEY","modelName":"AddressGeneral","calledMethod":"getWarehouses","methodProperties":{"CityRef":"YOUR_CITY_REF","WarehouseId":"5"}}' \
  | jq '.data[] | {Ref, Number, Description}'
```

Вставь полученные значения в `.env`:

```
NP_SENDER_REF=...                  # Counterparty Ref
NP_SENDER_CONTACT_REF=...          # ContactPerson Ref
NP_SENDER_CITY_REF=...             # City Ref
NP_SENDER_WAREHOUSE_REF=...        # Warehouse Ref
NP_SENDER_PHONE=380XXXXXXXXX
```

### 6. Запуск через Docker

```bash
cp .env.example .env
# отредактируй .env — токены, ALLOWED_USER_IDS, NP_SENDER_*

docker compose up -d --build
docker compose logs -f bot
```

Бот выполнит миграции автоматически на старте (`prisma migrate deploy`).

Останов:

```bash
docker compose down          # сохраняет данные
docker compose down -v       # ВНИМАНИЕ: удаляет volume с PostgreSQL
```

### 7. Запуск без Docker (локально для разработки)

```bash
npm install
cp .env.example .env
# отредактируй .env, DATABASE_URL должен указывать на доступный Postgres

npx prisma migrate deploy
npm run dev
```

### 8. Как протестировать создание ТТН

1. Напиши боту в личку `/start` — должен ответить приветствием. Если не отвечает — проверь `ALLOWED_USER_IDS`.
2. Добавь бота в группу (см. шаги 2-3).
3. Отправь в группу:
   ```
   /ttn
   Имя: Тест Тестовий
   Телефон: 0991234567
   Город: Одеса
   Отделение: 5
   Товар: Тестова посилка
   Цена: 100
   Вес: 0.5
   Оплата: получатель
   Наложка: нет
   ```
4. Бот ответит карточкой с номером ТТН и ссылкой на трекинг.
5. Проверь историю: `/last`.
6. Проверь статус: `/status <номер_ттн>`.

> Совет: для теста создавай ТТН с минимальной ценой и весом — НП не списывает деньги до момента сдачи отправления, но не плоди мусор. Лишние ТТН можно удалить в личном кабинете.

---

## Архитектура

```
src/
├── main.ts              entry point + graceful shutdown
├── config/              env validation (zod) + типизированный конфиг
├── bot/
│   ├── index.ts         сборка grammY-бота, error handler
│   ├── commands.ts      handlers для /start /help /ttn /last /status
│   ├── middleware.ts    auth (whitelist user_id, chat_id) + rate-limit
│   └── formatter.ts     HTML-форматирование ответов
├── novaposhta/
│   ├── client.ts        низкоуровневый HTTP-клиент + логирование в БД
│   ├── service.ts       findCity / findWarehouse / createTtn / track
│   └── types.ts         типы ответов NP
├── orders/
│   ├── parser.ts        текст → OrderDraft (синонимы полей RU/UA/EN)
│   ├── validator.ts     OrderDraft → ParsedOrder + список ошибок
│   ├── service.ts       Prisma persistence + защита от дублей
│   └── types.ts
├── errors/              типизированные ошибки + перевод NP-ошибок в human-readable
└── utils/
    ├── logger.ts        pino с redact секретов
    ├── phone.ts         нормализация UA-телефонов
    └── rateLimit.ts     sliding-window in-memory rate limiter
```

### Защита секретов

- API-ключи только в env, в репозитории — `.env.example` без реальных значений
- `.env` в `.gitignore` и `.dockerignore`
- pino redact: `apiKey`, `NOVA_POSHTA_API_KEY`, `TELEGRAM_BOT_TOKEN`
- В `NpRequestLog.requestBody` сохраняется тело без `apiKey`

### Защита от дублей

В таблице `Ttn` ищется запись с одинаковыми `phone` + `warehouseNumber` + `description` + `cost` за последние 5 минут. Если найдена — бот возвращает существующий номер вместо создания дубликата.

### Rate-limit

In-memory sliding window: по умолчанию **10 команд в минуту на пользователя** (`RATE_LIMIT_PER_MINUTE`).

---

## Полезные команды

```bash
# Логи бота
docker compose logs -f bot

# Логи Postgres
docker compose logs -f postgres

# Войти в БД
docker compose exec postgres psql -U npbot -d npbot

# Посмотреть последние ТТН
docker compose exec postgres psql -U npbot -d npbot \
  -c "SELECT id, \"ttnNumber\", \"recipientName\", \"createdAt\" FROM \"Ttn\" ORDER BY id DESC LIMIT 10;"

# Посмотреть последние NP-запросы
docker compose exec postgres psql -U npbot -d npbot \
  -c "SELECT id, \"calledMethod\", success, \"durationMs\", \"createdAt\" FROM \"NpRequestLog\" ORDER BY id DESC LIMIT 20;"

# Перегенерировать Prisma-клиент локально
npx prisma generate

# Создать новую миграцию (dev only)
npx prisma migrate dev --name some_change
```

---

## Лицензия

MIT
