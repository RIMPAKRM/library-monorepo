# PLAN.md — План задач

Каждая задача рассчитана на один заход агента. Статус: ✅ готово, ⬜ не сделано.

## Этап 1. Скелет и инфраструктура

- [x] Инициализация monorepo: root package.json workspaces, .gitignore, README ✅
- [x] `agents.md` — правила проекта для агента ✅
- [x] Backend: Express + TS + Sequelize + MySQL конфиг, env, errorHandler ✅
- [x] Frontend: Vite + React 19 + Tailwind + роутер + api-клиент ✅

## Этап 2. Backend — модели и модули

- [x] Модели User, RefreshToken + миграции 001, 006 ✅
- [x] Модуль auth: register/login/refresh/rotate/logout/me, JWT, middleware ✅
- [x] Модель Book + миграция 002; модуль books CRUD + поиск/пагинация ✅
- [x] Модель BookCopy + миграция 003; модуль copies ✅
- [x] Модель Loan + миграция 004; loan.service с транзакциями ✅
- [x] Модель QueueEntry + миграция 005; очередь FIFO + резерв на 48 ч ✅
- [x] Модуль users: профиль, список, смена роли, удаление ✅

## Этап 3. Frontend — страницы

- [x] Layout, навигация, ProtectedRoute/RoleGuard ✅
- [x] Страницы auth: Login, Register ✅
- [x] Каталог `/books` + поиск + пагинация; `/books/:id` с экземплярами ✅
- [x] `/my-loans`, `/my-queue`, `/profile` ✅
- [x] `/librarian` — панель библиотекаря; `/admin` — панель модератора ✅
- [x] Модалки книги/экземпляра, ErrorBoundary ✅

## Этап 4. Задания приложения ТЗ (эта неделя)

- [x] Статусы выдачи: добавлен `CANCELLED` (5 статусов), карта переходов `LOAN_STATUS_TRANSITIONS` в `loan.transitions.ts`, 409 на недопустимый переход ✅
- [x] Журнал действий: `loan_audit_log` (модель + миграция 007 + 009 seq), запись в той же транзакции, `GET /api/loans/:id/history` ✅
- [x] Чужие ресурсы → 403: `returnLoan`, `cancelLoan`, `leaveQueue`, `claimQueueEntry`, `requireRole` ✅
- [x] Поиск MySQL: `Op.iLike` → `Op.like` в `book.service.ts` и `user.service.ts` ✅
- [x] Отчёт `GET /api/reports?from&to` — один SQL с GROUP BY, `export=csv` ✅
- [x] Миграции через Umzug вместо `sequelize.sync`; `db:migrate` создаёт все таблицы на пустой базе ✅
- [x] Отмена выдачи: `PATCH /api/loans/:id/cancel` + миграция 008 (ENUM + CANCELLED) ✅
- [x] Демо-данные: пользователи всех ролей, 22 книги, ~47 экземпляров, 32 выдачи ✅
- [x] Фронтенд: бейдж CANCELLED, кнопка «Отменить», кнопка «Скачать CSV» ✅
- [x] Тесты: Jest + supertest, 32 кейса; `scripts/parallel-loans.ts` (10 параллельных → 1×201 + 9×409) ✅

## Этап 5. Документы и история

- [x] `docs/SPEC.md`, `docs/PLAN.md` ✅
- [x] `docs/AI_LOG.md` — 12+ задач, 3 ошибки агента ✅
- [x] `docs/AI_REVIEW.md` — аудит: права, JWT, SQLi, валидация ✅
- [x] `docs/AGENT_REPORT.md` — по шаблону, студент RIMPAKRM ✅
- [x] `docs/prompts/` — выгрузки сессий ✅
- [x] `agents.md` — правила после ошибок агента (3+ коммита) ✅
- [x] `opencode.json` — исключение лишних файлов из контекста ✅
- [ ] Push на GitHub — выполняет студент
