# AI Закупщик

Интеграционный репозиторий приложения для планирования закупок. Он фиксирует совместимую пару версий [бэкенда](https://github.com/Terafluxxx/ai-buyer-backend) и [фронтенда](https://github.com/Terafluxxx/ai-buyer-frontend) как Git submodules.

## Запуск

Для запуска нужны Git и работающий Docker Desktop с Docker Compose. Клонируйте проект вместе с зафиксированными версиями компонентов.

```sh
git clone --recurse-submodules https://github.com/Terafluxxx/.github.git ai-buyer
cd ai-buyer
```

Если репозиторий уже клонирован, выполните `git submodule update --init --recursive` из его корня.

Создайте `.env` в корне и сохраните его для повторных запусков с тем же томом PostgreSQL. В Windows PowerShell этот блок создаёт файл при его отсутствии.

```powershell
if (-not (Test-Path .env)) {
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $dbPassword = [Convert]::ToBase64String($bytes)
    $rng.GetBytes($bytes)
    $jwtSecret = [Convert]::ToBase64String($bytes)
    $rng.Dispose()
    @("DATABASE_PASSWORD=$dbPassword", "JWT_SECRET=$jwtSecret") | Set-Content -Encoding ascii .env
}
```

В Bash для генерации значений используется OpenSSL.

```sh
if [ ! -e .env ]; then
  (umask 077; printf 'DATABASE_PASSWORD=%s\nJWT_SECRET=%s\n' "$(openssl rand -hex 24)" "$(openssl rand -base64 32)" > .env)
fi
```

```sh
docker compose up --build --detach --wait
```

Откройте `http://127.0.0.1:8080` и зарегистрируйтесь. При занятом порте добавьте `APP_PORT=8081` в `.env` и откройте `http://127.0.0.1:8081`. Остановить приложение можно командой `docker compose down`. Она сохраняет данные в томе PostgreSQL.

### Демо-данные и проверка

Если установлен Node.js 22, `node frontend/scripts/seed-demo.js` заполнит приложение демо-данными через общий адрес. Данные для входа — `demo@demo.ru` и `demo12345`. При другом порте задайте `API_URL` для скрипта, например `$env:API_URL = 'http://127.0.0.1:8081'` в PowerShell.

`node scripts/smoke-test.mjs` проверяет сборку SPA, открытие вложенного маршрута, авторизацию, запись товара, дашборд и рекомендации через общий адрес. Скрипт создаёт тестовую организацию и товар. Запускайте его на выделенном тестовом стеке. Для другого порта передайте адрес первым аргументом. Этот сценарий также выполняется в GitHub Actions на новом томе PostgreSQL.

## Как связаны компоненты

Браузер обращается к Nginx. Nginx отдаёт сборку Vue и направляет `/api/` в Spring Boot по внутренней сети Compose. Backend применяет Flyway-миграции и работает с PostgreSQL. Настройки сервера и БД наследуются из `backend/compose.yaml`. Host-порт публикуется у Nginx.

Клиент получает через API каталог, остатки, продажи, показатели дашборда и рекомендации. Бэкенд рассчитывает рекомендации и публикует готовые снимки аналитики. Поставщиками, CSV-импортом и закупками также управляет API бэкенда. Описание бизнес-процессов и требований находится в [docs](docs).

## Обновление компонентов

Работа над компонентом идёт в его репозитории. После слияния PR в `main` компонента обновите его ссылку в рабочей ветке интеграционного репозитория. Эти команды обновляют бэкенд.

```sh
git submodule update --init --recursive
git submodule update --remote backend
git add backend
git diff --cached --submodule=log
```

Для фронтенда используйте `frontend` в этих командах. Соберите приложение из корня, проверьте нужный сценарий и включите обновлённые ссылки в PR для `.github`. Так каждый коммит интеграционного репозитория задаёт точную пару версий. Для обычного запуска используйте `git submodule update --init --recursive`, чтобы восстановить именно эту пару.

## API

| Среда | Адрес |
| --- | --- |
| Локальная сборка | `http://127.0.0.1:8080/api/v1` |
| Swagger UI | `http://127.0.0.1:8088` |
| Prism | `http://127.0.0.1:4010` |
| Vue через Prism | `http://127.0.0.1:5173` |

Контракт описан в [OpenAPI](docs/api/openapi.yaml). Операции и ограничения собраны в [карте ресурсов](docs/api/resources.md). Изменения фиксируются в [журнале API](docs/api/changelog.md). Архитектурное решение описано в [ADR 005](docs/adr/api_style.md).

Для просмотра документации запустите `docker compose -f compose.api.yaml up -d` и откройте `http://127.0.0.1:8088`. Для выполнения запросов из Swagger выберите сервер Prism. Чтобы проверить реальную сборку, используйте Bruno или curl.

### Запуск Prism

```sh
npx --yes --package @stoplight/prism-cli@5.16.0 prism mock --host 127.0.0.1 --port 4010 --errors docs/api/openapi.yaml
```

Для проверки Vue с примерами Prism запустите Vite с настройками прокси из каталога `frontend`.

```sh
npm ci
npm run dev -- --config ../docs/api/vite.mock.config.mjs
```

Prism возвращает примеры ответов без сохранения данных. Используйте тестовые email `buyer@example.org` и пароль `example-password`. Для прямого вызова защищённого mock-метода передайте `Authorization: Bearer mock-token`.

### JWT и примеры запросов

Заполните локальный `.env` по [шаблону](.env.example), как описано в разделе запуска. `POST /auth/register` создаёт организацию и пользователя, а `POST /auth/login` выдаёт JWT на 3600 секунд. Передавайте `accessToken` из ответа в `Authorization: Bearer <token>`.

```bash
API=http://127.0.0.1:8080/api/v1
curl -i "$API/auth/register" -H 'Content-Type: application/json' \
  --data '{"name":"Buyer","email":"buyer@example.org","password":"example-password","companyName":"Example Shop"}'

curl -i "$API/auth/login" -H 'Content-Type: application/json' \
  --data '{"email":"buyer@example.org","password":"example-password"}'

read -rs TOKEN
curl -i "$API/products" -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' --data '{"sku":"COFFEE-1","name":"Coffee"}'
curl -i "$API/products?q=COFFEE&page=0&size=20" -H "Authorization: Bearer $TOKEN"
curl -i "$API/recommendations?onlyPurchasable=false" -H "Authorization: Bearer $TOKEN"
```

После команды `read -rs TOKEN` вставьте `accessToken` и нажмите Enter. API отвечает `401` при недействительной сессии и `403`, если запрошенная через `/companies/{id}` организация вне области текущего JWT. Ошибки возвращаются как `application/problem+json`. До первого снимка аналитики `/dashboard` и `/recommendations` могут вернуть `409 ANALYTICS_NOT_READY`.

### Коллекция API

Откройте `tests/api` как коллекцию Bruno или запустите CLI из этого каталога. Сценарии создают временные учебные организации и сохраняют JWT в переменной текущего прогона. Для повторяемой проверки используйте отдельную базу.

```sh
cd tests/api
npx --yes --package @usebruno/cli@4.4.0 bru run -r --env Local
```

Если приложение слушает другой порт, добавьте `--env-var baseUrl=http://127.0.0.1:18082/api/v1`.
