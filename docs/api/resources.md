# Ресурсы API

Ресурсы сопоставлены с [моделью домена](../data/domain.puml). Префикс сервера — `/api/v1`. Всего 44 операции. Таблица кодов для каждой операции находится в [OpenAPI](openapi.yaml).

| Сущность или представление | Публичный путь | Операции и правила жизненного цикла |
| --- | --- | --- |
| `app_user`, сессия | `/auth/register`, `/auth/login`, `/auth/me`, `/auth/logout` | POST регистрации создаёт пользователя вместе с организацией, POST входа выдаёт JWT, GET читает свой профиль, POST выхода отзывает сессию. |
| `company` | `/companies/current`, `/companies/{id}` | GET текущей организации или своей организации по ID. Создание встроено в регистрацию. |
| `product` | `/products`, `/products/{id}` | POST создаёт товар, GET читает один или список с `q`, `category`, `sort`, `page`, `size`. PATCH меняет поля с `version`. DELETE доступен при отсутствии зависимостей. |
| `inventory` | `/inventory`, `/products/{id}/inventory` | GET списка с `productId` и пагинацией, GET одной записи и PUT количества. Остаток появляется вместе с товаром. |
| `sale` | `/sales`, `/sales/summary`, `/products/{id}/sales/{day}` | GET списка за период и сводки. PUT заменяет дневной итог по составному ключу. Список поддерживает фильтр `productId` и страницы. |
| `supplier` | `/suppliers`, `/suppliers/{id}` | POST, GET списка с `q`, `sort`, `page`, `size`, GET по ID, PATCH имени, DELETE при отсутствии зависимостей. |
| `supplier_product` | `/products/{id}/suppliers`, `/suppliers/{id}/products`, `/suppliers/{supplier}/products/{product}` | GET предложений с пагинацией, PUT условий по ключу «поставщик и товар», DELETE предложения с версией. |
| `purchase`, `purchase_item` | `/purchases`, `/purchases/{id}`, `/purchases/{id}/status` | POST черновика, GET деталей и списка с фильтрами, PUT состава черновика. PATCH статуса управляет переходами `DRAFT → CREATED → ORDERED → RECEIVED` и отменой до приёмки. Позиции меняются вместе с черновиком. |
| `purchase_route`, решение | `/purchase-routes/current`, `/purchases/{id}/approval` | GET своего маршрута, PATCH решения назначенного руководителя по версии заявки. Для отчёта GET /purchases принимает dateFrom, dateTo и считает итоги по всей выборке. |
| `purchase_event` | `/notifications`, `/notifications/{id}` | GET доставленных сообщений текущего сотрудника, PATCH отметки о прочтении. |
| `import_job`, `import_row_error` | `/imports`, `/imports/{id}`, `/imports/{id}/errors` | POST запускает импорт. GET читает состояние и ошибки строк с пагинацией. |
| `calculation_job` | `/analytics/recalculations`, `/analytics/recalculations/{id}` | POST планирует пересчёт. GET возвращает состояние задания. |
| `analytics_snapshot`, `recommendation` | `/analytics/policy`, `/recommendations`, `/recommendations/{id}`, `/dashboard` | GET параметров расчёта, списка с фильтрами и страницами, одной рекомендации и сводки по снимку. Снимок создаёт сервер. |

Таблицы отзыва сессий, ограничения частоты и дедупликации запросов поддерживают эти операции внутри сервера. Общие параметры `page` и `size` используют нумерацию от нуля и размер 1–100. История закупок, импорта и снимков сохраняется для просмотра.
