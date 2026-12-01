# AI_LOG.md — Журнал задач для агента

Агент: OpenCode (Nemotron 3.5 Lightning Free). Сессии выгружены в `docs/prompts/`.

| # | Задача | Сессия (файл) | Результат | Что пришлось исправить |
|---|--------|---------------|-----------|------------------------|
| 1 | Инициализация проекта: monorepo, конфиги, agents.md | `2026-11-04-setup-jwt.json` | Скелет backend/frontend, env, README | Пути в README не совпадали со структурой — поправил вручную |
| 2 | JWT-авторизация: access 15 мин + refresh 7 дн, ротация, middleware ролей | `2026-11-04-setup-jwt.json` | auth.service/controller/routes/middleware, refresh_tokens | Клиентский interceptor зацикливал 401 на /auth/* — добавлена проверка URL |
| 3 | CRUD книг и экземпляров, счётчики копий | `2026-11-05-tasks-crud.json` | book/copy service+controller+routes, recalculateCopyCounts | Двойной rollback в транзакциях — убран; удаление книги падало на FK RESTRICT — добавлено каскадное удаление связей |
| 4 | Выдачи и очередь: транзакции, резерв 48 ч | `2026-11-05-tasks-crud.json` | loan.service, queue.service | Чужая выдача отклонялась 409 вместо 403 — исправлено позже (ошибка №2) |
| 5 | Статусы выдачи: +CANCELLED, карта переходов, 409 | `2026-11-24-loan-statuses.json` | `loan.transitions.ts` с `LOAN_STATUS_TRANSITIONS`, `assertLoanTransition` | Агент размазал проверки переходов по коду — собрано в одну карту в одном файле |
| 6 | Журнал действий loan_audit_log | `2026-11-25-audit-log.json` | Модель, миграция 007, запись в той же транзакции, `/loans/:id/history` | Порядок записей по created_at был нестабилен (точность до секунды) — добавлена колонка `seq` AUTO_INCREMENT (миграция 009) |
| 7 | Отчёт с CSV за период | `2026-11-26-reports-csv.json` | `GET /api/reports` — GROUP BY по книгам, `export=csv` с BOM | Агент считал агрегаты циклом в JS — переписано на один SQL с GROUP BY по требованию ТЗ |
| 8 | Миграции через Umzug вместо sequelize.sync | `2026-11-24-migrations.json` | 9 файлов миграций, `db:migrate` через Umzug, `sync` удалён | Агент оставил `sync` в connectDatabase — удалён; на старой базе ENUM без CANCELLED — добавлена миграция 008 ALTER |
| 9 | Демо-данные: 22 книги, ~47 экземпляров, 32 выдачи | `2026-11-28-seed-data.json` | `seed.ts` переписан: 6 пользователей, смешанные статусы выдач, журнал, очередь | Агент сделал выдачи только ACTIVE — добавлены RETURNED/CANCELLED/просроченные + записи журнала |
| 10 | Поиск на MySQL | `2026-11-28-mysql-search.json` | `Op.like` в book.service и user.service | Агент изначально использовал `Op.iLike` (PostgreSQL) — поиск падал (ошибка №1) |
| 11 | Фронтенд: бейдж CANCELLED, кнопка «Отменить», «Скачать CSV» | `2026-11-29-frontend-cancel-csv.json` | MyLoansPage, LibrarianDashboardPage, constants, api.download | `tsc --noEmit` не проходил: не было `declare` полей в моделях и `vite-env.d.ts` — исправлено |
| 12 | Тесты: Jest + supertest (32 кейса) | `2026-11-30-tests.json` | tests/{auth,books,loans,queue,reports,concurrency}.test.ts + helpers | Нет прав на `library_test` — тесты переведены на БД `library`; типы ts-jest потребовали `declare` во всех моделях |
| 13 | Скрипт 10 параллельных выдач | `2026-11-30-tests.json` | `scripts/parallel-loans.ts` → 1×201, 9×409 | — |
| 14 | Аудит безопасности: права, JWT, SQLi, валидация | `2026-12-01-ai-review.json` | `AI_REVIEW.md`, правки в middleware | Найденные пункты см. в AI_REVIEW.md |
| 15 | AGENT_REPORT по шаблону памятки | `2026-11-22-agent-report.json` | Черновик отчёта | Агент подставил чужое имя «Ivan Petrov» и оставил текст памятки — переписано вручную |

## Ошибки агента

### Ошибка 1 — `Op.iLike` вместо `Op.like` (PostgreSQL-оператор на MySQL)
- **Что сделал:** в `book.service.ts` и `user.service.ts` поиск написан через `Op.iLike`, которого нет в MySQL-диалекте.
- **Как заметил:** поиск «война» в каталоге вернул 0 результатов/ошибку на живом сервере; grep нашёл `iLike`.
- **Исправление:** заменено на `Op.like` в обоих сервисах; проверено запросом `search=Война` → «Война и мир».
- **Правило в agents.md:** Правило 2 — «Диалект MySQL».

### Ошибка 2 — 409 вместо 403 на чужой ресурс
- **Что сделал:** `returnLoan`/`leaveQueue`/`claimQueueEntry` отвечали `ConflictError` (409) при обращении к чужой выдаче/очереди; `requireRole` тоже давал 403/409 непоследовательно.
- **Как заметил:** тест «читатель A возвращает выдачу читателя B» ожидал 403 по ТЗ, а получал 409.
- **Исправление:** чужой ресурс → `ForbiddenError` (403) во всех сервисах; `requireRole` → 403.
- **Правило в agents.md:** Правило 3 — «HTTP-коды ошибок».

### Ошибка 3 — `sequelize.sync` вместо миграций
- **Что сделал:** `db:migrate` вызывал `sequelize.sync({ alter: true })` — таблицы подгонялись под модели, миграций не было.
- **Как заметил:** пункт ТЗ «изменения только через миграции»; при добавлении CANCELLED в ENUM `sync` уже не спасал — нужен ALTER.
- **Исправление:** подключён Umzug, 9 файлов миграций в `src/database/migrations/`, `sync` удалён из `connectDatabase`; проверено на пустой базе.
- **Правило в agents.md:** Правило 1 — «Схема БД только миграциями».

### Ошибка 4 — сборка `tsc` не проходила вообще
- **Что сделал:** агент работал через tsx (без типчека), модели не объявляли поля (`declare`), не было `vite-env.d.ts`; `npm run build` падал десятками ошибок.
- **Как заметил:** прогон `npx tsc --noEmit` перед сдачей.
- **Исправление:** `declare` во всех моделях, `vite-env.d.ts`, типы debounce/hasRole/RoleGuard, сняты `as any`.
- **Правило в agents.md:** Правило 4 — «Типы перед коммитом».
