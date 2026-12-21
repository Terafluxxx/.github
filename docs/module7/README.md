# Модуль 7. Интерфейс и автоматизация

- [Сценарии организации](../requirements/user_scenarios.md) и [спецификация экранов с анализом UX](ui_spec.md).
- [Прототип V1 и V2](prototype/index.html) и [протокол проверок](prototype/testing_protocol.md).
- [ADR 004 с сопоставлением трёх способов разработки](adr/004_interface_approach.md).
- [Маршрут, webhook и 10 снимков](automation/README.md).
- [Контракт](../api/openapi.yaml) и [изменения API](../api/changelog.md).

## Повторная проверка

Запустите [отдельную демонстрационную среду](../../README.md#интерфейс). Используйте PowerShell из корня интеграционного репозитория с тем же DEMO_PASSWORD. Для тестов нужны Node.js 22+, Chrome и библиотеки из команды ниже. Сам HTML-прототип открывается без установки библиотек.

```powershell
$qa = Join-Path $env:TEMP 'buyer-m7-qa'
npm install --prefix $qa playwright-core @apidevtools/swagger-parser ajv ajv-formats
$env:NODE_PATH = Join-Path $qa 'node_modules'
node tests/module7/prototype.cjs
node tests/module7/browser.cjs
node tests/module7/api.cjs
node tests/module7/ux.cjs
node scripts/smoke-test.mjs
```

Тесты используют [общий тестовый стенд](../../README.md#тестовый-стенд) на порту 8081. Браузерные сценарии перезаписывают снимки в этом каталоге. Сценарий закупки ожидает актуальную рекомендацию, оформляет поставку и увеличивает складской остаток на 12. После нескольких прогонов у товара может исчезнуть дефицит. Тогда уменьшите остаток в интерфейсе и дождитесь нового снимка. API-тест создаёт отклонённую заявку. Smoke-тест регистрирует изолированную организацию. Не запускайте эти тесты с рабочими данными.

Код хранится в [frontend/src](../../frontend/src/) и [backend/src](../../backend/src/). Реестр закупок поддерживает одно предложение в форме новой заявки, полный состав из API отображается в карточке. Управление сотрудниками, редактирование справочника поставщиков и импорт через интерфейс остаются за пределами итерации.
