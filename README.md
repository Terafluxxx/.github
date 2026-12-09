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
