# AI Закупщик · запуск из интеграционного репозитория

Нужны Git, Docker с Compose v2.24.4+ и доступ к обоим сабмодулям, Docker Hub, Maven Central и npm. Для команд ниже нужны Bash и OpenSSL, для автоматической проверки — Node.js 22. В Windows команду генерации можно заменить блоком PowerShell из README. Java и PostgreSQL на хосте не требуются.

## Чистая установка

До слияния PR №20 добавьте к git clone параметр `--branch feature/module8-integration`.

```bash
git clone --recurse-submodules https://github.com/Terafluxxx/.github.git ai-buyer
cd ai-buyer
git submodule update --init --recursive
git submodule status
if [ ! -e .env ]; then
  (umask 077
   printf 'DATABASE_PASSWORD=%s\nJWT_SECRET=%s\n' "$(openssl rand -hex 24)" "$(openssl rand -base64 32)" > .env)
fi
docker compose config --quiet
docker compose up --build -d --wait --wait-timeout 180
docker compose ps
```

Команды запускайте в корне. Compose читает compose.yaml. Для систем, ожидающих docker-compose.yml, предусмотрен явный вызов `docker compose -f docker-compose.yml up --build -d --wait`. Оба используют один проект ai-buyer. Если git submodule status выводит минус или плюс перед SHA, проверьте локальные изменения, затем повторите update без --remote. Для повторного запуска сохраняйте исходный .env. Не публикуйте полный вывод docker compose config.

| Переменная .env | Назначение | Значение по умолчанию |
|---|---|---|
| DATABASE_PASSWORD | Пароль PostgreSQL для инициализации тома и подключения сервера | обязательна |
| JWT_SECRET | Ключ подписи JWT, Base64 от 32 случайных байт | обязательна |
| DATABASE_NAME | Имя БД, входит в DATABASE_URL внутри сети | aibuyer |
| DATABASE_USER | Роль PostgreSQL | aibuyer |
| APP_MODE | Активный профиль Spring | local |
| APP_PORT | Порт Nginx на 127.0.0.1 | 8080 |

Шаблон .env.example перечисляет параметры. Для имён БД и роли используйте строчные латинские буквы, цифры и подчёркивания. Смена параметров в .env не меняет уже созданную роль. Если занят 8080, задайте APP_PORT=8090 и замените порт в проверке. Для стенда модуля 7 зарезервирован 8081.

## Контроль

Ожидаются три healthy-сервиса. Откройте http://127.0.0.1:8080, зарегистрируйте организацию, создайте товар в каталоге и сверьте карточку. Повторяемый тест на отдельном стенде создаёт новые учебные данные и кратковременно останавливает весь проект. Перед запуском убедитесь, что никто не работает с этим стендом.

```bash
node scripts/smoke-test.mjs http://127.0.0.1:8080 --recreate
```

Проверяются SPA, авторизация, профиль, товар, рекомендации и дашборд. После down и up тот же JWT должен прочитать товар по прежнему ID с тем же SKU. Критерий успеха — Persistence passed. Остановка без удаления тома — `docker compose down`. Флаг -v удаляет данные и допускается только на одноразовом runner.

При сбое проверьте `docker compose ps -a` и `docker compose logs --tail 80 db backend frontend`. При ошибке пароля верните исходный .env. При ошибке сборки проверьте версии сабмодулей и доступность реестров. Перед отправкой логов удалите конфиденциальные данные.

## Повтор у другого участника

В чистой директории повторите установку с той же веткой. Приложите к PR версии ОС и Docker Compose, вывод git rev-parse HEAD, git submodule status, docker compose ps и итог теста. Это отдельная проверка от запуска в CI.
