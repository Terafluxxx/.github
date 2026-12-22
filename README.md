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

Откройте `http://127.0.0.1:8080` и зарегистрируйтесь. Остановить приложение можно командой `docker compose down`. Она сохраняет данные в томе PostgreSQL.

### Локальные порты

| Порт | Назначение | Запуск |
| --- | --- | --- |
| 8080 | Основная сборка, интерфейс и API | `docker compose up --build -d --wait` |
| 8081 | Общий тестовый стенд, интерфейс и API с отдельной базой | [Запуск тестового стенда](#тестовый-стенд) |
| 8088 | Swagger UI | [Просмотр контракта](#api) |
| 5173 | Разработка Vue с обновлением при сохранении | `npm run dev` в `frontend` |
| 4010 | Заглушка API Prism | [Запуск Prism](#запуск-prism) |

Оба экземпляра приложения могут работать одновременно. Каждый публикует только один адрес Nginx на `127.0.0.1`. Внутри каждой сети Docker Nginx слушает порт 80, Spring Boot — 8080, PostgreSQL — 5432. Документацию, сервер разработки и заглушку запускайте по необходимости. По умолчанию Vite проксирует API на 8080. Для подключения к тестовому стенду перед запуском Vite задайте `API_URL=http://127.0.0.1:8081`.

### Демо-данные и проверка

Если установлен Node.js 22, `node frontend/scripts/seed-demo.js` заполнит приложение демо-данными через общий адрес. Данные для входа — `demo@demo.ru` и `demo12345`. По умолчанию скрипт использует порт 8080. Для тестового стенда задайте `$env:API_URL = 'http://127.0.0.1:8081'` в PowerShell.

`node scripts/smoke-test.mjs` по умолчанию проверяет тестовый стенд на 8081. Скрипт создаёт тестовую организацию и товар, проверяет маршруты, авторизацию, дашборд и рекомендации. В GitHub Actions адрес 8080 передаётся первым аргументом, так как CI поднимает собственную изолированную сборку с новой базой.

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

## Интерфейс

Приложение собрано на Vue 3 и Vite поверх REST API. [ADR 004](docs/module7/adr/004_interface_approach.md) содержит сравнение способов разработки и план отката. В [спецификации](docs/module7/ui_spec.md) перечислены вход, регистрация, профиль, дашборд, рекомендации, каталог, карточка товара, остатки, продажи, реестр заявок с отчётом, новая заявка, карточка заявки и общее окно уведомлений.

- Обычная среда доступна по `http://127.0.0.1:8080` после запуска выше. Регистрация создаёт отдельную компанию с одиночным процессом закупки.
- [Автономный прототип](docs/module7/prototype/index.html) откройте локально в браузере. Переключатель V1/V2 изменяет макет. [Протокол и задания](docs/module7/prototype/testing_protocol.md) находятся рядом.

### Тестовый стенд

Для всех локальных интеграционных проверок используйте `http://127.0.0.1:8081`. Файл `compose.test.yaml` заменяет проброс порта и задаёт имя проекта `buyer-module7`, чтобы сохранить тестовую базу с двумя сотрудниками. Не задавайте `APP_PORT=8081` для основной сборки. В корне нужен `.env` из раздела запуска. Задайте локальный пароль длиной 8–72 символа ASCII. При повторном запуске сохраняется пароль, использованный при создании сотрудников.

```powershell
$env:DEMO_PASSWORD = Read-Host 'Пароль учебных сотрудников' -MaskInput
docker compose -f compose.yaml -f compose.test.yaml up --build -d --wait
```

Откройте обычное и приватное окна браузера. В первом войдите как закупщик `buyer@module7.test`, во втором как руководитель `manager@module7.test`. Используйте одинаковый пароль из DEMO_PASSWORD. Для подачи откройте «Рекомендации» → «Создать заявку» или «Заявки» → «Новая заявка». Руководитель получает событие в меню «Уведомления». После решения закупщик оформляет и принимает заказ. На странице «Заявки» доступен отчёт за период.

[Пошаговая демонстрация](docs/module7/automation/README.md) · [Проверки модуля](docs/module7/README.md)

Остановка демосреды из того же окна PowerShell сохраняет данные.

```powershell
docker compose -f compose.yaml -f compose.test.yaml down
Remove-Item Env:DEMO_PASSWORD
```

## API

| Среда | Адрес |
| --- | --- |
| Локальная сборка | `http://127.0.0.1:8080/api/v1` |
| Тестовый стенд | `http://127.0.0.1:8081/api/v1` |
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
npx --yes --package @usebruno/cli@4.4.0 bru run -r --env Test
```

Окружение `Test` обращается к 8081. Окружение `Local` оставлено для основной сборки на 8080.

## Практическая работа №8

[Запуск и проверка тома](docs/module8/deployment_instruction.md) · [Паспорт инструментов и правила ветки](docs/module8/tooling.md) · [Отчёт](docs/module8/report.pdf)

Из корня с заполненным .env выполните `docker compose up --build -d --wait`. Для проверки на одноразовом стенде запустите `node scripts/smoke-test.mjs http://127.0.0.1:8080 --recreate`. Команда временно остановит сервисы и проверит сохранность товара после запуска.

GitHub Actions получает оба сабмодуля по закреплённым SHA, собирает компоненты, выполняет статический анализ и тесты, затем собирает образы и проверяет приложение через Nginx. После успеха задание publish отправляет проверенные образы в GHCR с тегом GITHUB_SHA для внутренних PR и main.
