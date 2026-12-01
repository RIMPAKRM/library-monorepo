# SPEC.md — Спецификация проекта "Библиотека"

Full-stack приложение библиотеки: каталог книг, экземпляры, выдачи, очередь ожидания, отчёты.

**Стек:** React 19 + TypeScript + Vite (frontend), Node.js + Express + Sequelize + MySQL 8 (backend), JWT (access 15 мин + refresh 7 дней в httpOnly cookie).

---

## 1. Сущности и таблицы

### `users`
| Колонка | Тип | Комментарий |
|---------|-----|-------------|
| id | UUID PK | |
| email | VARCHAR UNIQUE | логин |
| password_hash | VARCHAR | bcrypt |
| first_name, last_name | VARCHAR | |
| role | ENUM | `READER`, `LIBRARIAN`, `MODERATOR` |
| created_at, updated_at | DATETIME | |

### `books`
| Колонка | Тип | Комментарий |
|---------|-----|-------------|
| id | UUID PK | |
| title, author | VARCHAR | |
| isbn | VARCHAR UNIQUE NULL | |
| description | TEXT NULL | |
| cover_url | VARCHAR NULL | |
| copies_count, available_copies_count | INT | денормализованные счётчики, пересчитываются сервисом |
| created_at, updated_at | DATETIME | |

### `book_copies`
| Колонка | Тип | Комментарий |
|---------|-----|-------------|
| id | UUID PK | |
| book_id | UUID FK → books | RESTRICT |
| inventory_number | VARCHAR UNIQUE | INV-NNN |
| status | ENUM | `AVAILABLE`, `BORROWED`, `RESERVED`, `LOST` |
| created_at, updated_at | DATETIME | |

### `loans`
| Колонка | Тип | Комментарий |
|---------|-----|-------------|
| id | UUID PK | |
| user_id | UUID FK → users | читатель |
| copy_id | UUID FK → book_copies | |
| loaned_at | DATETIME | дата выдачи |
| due_date | DATETIME | срок возврата (по умолчанию +14 дней) |
| returned_at | DATETIME NULL | |
| status | ENUM | `ACTIVE`, `RETURNED`, `OVERDUE`, `LOST`, `CANCELLED` |
| created_at, updated_at | DATETIME | |

### `loan_audit_log` — журнал действий
| Колонка | Тип | Комментарий |
|---------|-----|-------------|
| id | UUID PK | |
| seq | BIGINT AUTO_INCREMENT UNIQUE | монотонный порядок записей (created_at — секундная точность) |
| loan_id | UUID FK → loans | CASCADE |
| changed_by_id | UUID FK → users | кто изменил статус |
| old_status | ENUM NULL | NULL для записи о создании выдачи |
| new_status | ENUM | |
| created_at | DATETIME | когда |

Запись создаётся **в той же транзакции**, что и смена статуса выдачи.

### `queue` — очередь ожидания книги
| Колонка | Тип | Комментарий |
|---------|-----|-------------|
| id | UUID PK | |
| user_id | UUID FK → users | |
| book_id | UUID FK → books | очередь на книгу, не на экземпляр |
| position | INT | позиция FIFO |
| status | ENUM | `WAITING`, `NOTIFIED`, `EXPIRED`, `FULFILLED`, `CANCELLED` |
| expires_at | DATETIME NULL | срок резерва для первого в очереди (48 ч) |
| created_at, updated_at | DATETIME | |

### `refresh_tokens`
| Колонка | Тип | Комментарий |
|---------|-----|-------------|
| id | UUID PK | |
| user_id | UUID FK → users | CASCADE |
| token | VARCHAR UNIQUE | хэшированный refresh-токен |
| expires_at | DATETIME | |
| revoked_at | DATETIME NULL | отзыв при logout/ротации |
| created_at | DATETIME | |

### Связи
```
users 1─N loans N─1 book_copies N─1 books
users 1─N queue N─1 books
loans 1─N loan_audit_log N─1 users (changed_by)
users 1─N refresh_tokens
```

---

## 2. Роли

| Действие | READER | LIBRARIAN | MODERATOR |
|----------|--------|-----------|-----------|
| Каталог, поиск, просмотр книг | ✓ | ✓ | ✓ |
| Создать/изменить книгу, экземпляры | | ✓ | ✓ |
| Удалить книгу/экземпляр | | | ✓ |
| Взять книгу (создать выдачу себе) | ✓ | | |
| Оформить выдачу читателю | | ✓ | ✓ |
| Вернуть свою выдачу | ✓ | | |
| Принять возврат любой выдачи | | ✓ | ✓ |
| Отменить свою активную выдачу | ✓ | ✓ (любую) | ✓ |
| Встать/покинуть очередь | ✓ | | |
| Забрать резерв из очереди | ✓ (свой) | | |
| Просмотр всех выдач/очереди, журнал | | ✓ | ✓ |
| Отчёт + CSV | | ✓ | ✓ |
| Управление пользователями | | | ✓ |

---

## 3. Бизнес-правила

### 3.1 Статусы выдачи и переходы
Карта переходов — единственный источник: `backend/src/modules/loans/loan.transitions.ts` (`LOAN_STATUS_TRANSITIONS`). Каждая смена статуса проходит `assertLoanTransition()`; недопустимый переход → **409**.

```
ACTIVE   → RETURNED | OVERDUE | CANCELLED | LOST
OVERDUE  → RETURNED | LOST
RETURNED → (терминальный)
CANCELLED → (терминальный)
LOST     → (терминальный)
```

### 3.2 Выдача и возврат
1. Читатель запрашивает экземпляр → если `AVAILABLE`, создаётся выдача `ACTIVE`, экземпляр → `BORROWED` (одна транзакция + запись в журнал).
2. У читателя не может быть двух `ACTIVE`-выдач одного экземпляра → 409.
3. Возврат: статус → `RETURNED`, `returned_at` = now, журнал. Если на книгу есть очередь `WAITING` — экземпляр → `RESERVED` первому в очереди (запись → `NOTIFIED`, `expires_at` = now + 48 ч). Иначе экземпляр → `AVAILABLE`.
4. Отмена (`ACTIVE → CANCELLED`): экземпляр освобождается по тем же правилам очереди.
5. Чужая выдача/очередь → **403**. Несуществующий ресурс → 404.
6. Резерв истёк → запись очереди → `EXPIRED`, резерв переходит следующему.

### 3.3 Отчёт
`GET /api/reports?from=…&to=…` — за период по каждой книге: число выдач и число отмен одним SQL-запросом с `GROUP BY`. `export=csv` — выгрузка CSV (UTF-8 BOM для Excel).

### 3.4 Аутентификация
- Access token — 15 минут, в `Authorization: Bearer`.
- Refresh token — 7 дней, httpOnly cookie, хранится хэш в `refresh_tokens`, ротация при `/refresh`; `revoked_at` при logout.
- `requireRole` → 403 при недостатке прав; без токена → 401.

---

## 4. API эндпоинты

| Модуль | Метод | Путь | Роль | Описание |
|--------|-------|------|------|----------|
| Auth | POST | `/api/auth/register` | — | Регистрация |
| Auth | POST | `/api/auth/login` | — | Вход, access + refresh cookie |
| Auth | POST | `/api/auth/refresh` | — | Обновление access по cookie |
| Auth | POST | `/api/auth/rotate` | — | Ротация refresh |
| Auth | POST | `/api/auth/logout` | All | Выход, отзыв refresh |
| Auth | GET | `/api/auth/me` | All | Текущий профиль |
| Users | GET | `/api/users` | MODERATOR | Список (поиск, пагинация) |
| Users | GET | `/api/users/:id` | All (свой)/MOD | Профиль |
| Users | PATCH | `/api/users/:id` | All (свой)/MOD | Обновить |
| Users | DELETE | `/api/users/:id` | MODERATOR | Удалить |
| Books | GET | `/api/books` | All | Каталог: `search`, `author`, `sortBy`, `page`, `limit` |
| Books | GET | `/api/books/:id` | All | Детали + экземпляры |
| Books | POST | `/api/books` | LIBR+MOD | Создать (с экземплярами) |
| Books | PATCH | `/api/books/:id` | LIBR+MOD | Обновить |
| Books | DELETE | `/api/books/:id` | MOD | Удалить (каскадно) |
| Books | GET | `/api/books/:bookId/copies` | All | Экземпляры книги |
| Books | POST | `/api/books/:bookId/copies` | LIBR+MOD | Добавить экземпляр |
| Copies | GET | `/api/copies` | All | Список (фильтр `status`, `bookId`) |
| Copies | GET/PATCH/DELETE | `/api/copies/:id` | LIBR+MOD (PATCH — LIBR+MOD, DELETE — MOD) | |
| Loans | POST | `/api/loans` | All | `{copyId}` — себе; `{copyId,userId}` — библиотекарь читателю |
| Loans | PATCH | `/api/loans/:id/return` | READER (своя), LIBR+MOD | Возврат; чужая → 403 |
| Loans | PATCH | `/api/loans/:id/cancel` | READER (своя), LIBR+MOD | Отмена ACTIVE; 409 при невалидном переходе |
| Loans | GET | `/api/loans/my` | All | Мои выдачи |
| Loans | GET | `/api/loans` | LIBR+MOD | Все выдачи (фильтры `status`, `userId`) |
| Loans | GET | `/api/loans/overdue` | LIBR+MOD | Просроченные |
| Loans | GET | `/api/loans/:id/history` | LIBR+MOD | Журнал смен статусов выдачи |
| Queue | POST | `/api/queue` | READER | `{bookId}` встать в очередь |
| Queue | DELETE | `/api/queue/:id` | READER (своя) | Покинуть; чужая → 403 |
| Queue | GET | `/api/queue/my` | READER | Мои позиции |
| Queue | PATCH | `/api/queue/:id/claim` | READER (своя) | Забрать зарезервированную |
| Queue | GET | `/api/queue` | LIBR+MOD | Вся очередь |
| Queue | PATCH | `/api/queue/:id/fulfill` | LIBR+MOD | Закрыть вручную |
| Reports | GET | `/api/reports` | LIBR+MOD | `?from=&to=` → JSON; `&export=csv` → CSV |

Ответы: `{ success, data }` или `{ success:false, error:{ code, message } }`. Коды: 400 валидация, 401 auth, 403 права/чужой ресурс, 404 не найдено, 409 конфликт состояния.

---

## 5. Экраны

| Путь | Экран | Роль |
|------|-------|------|
| `/login` | Вход | — |
| `/register` | Регистрация | — |
| `/books` | Каталог: поиск (debounce), карточки, пагинация, «Добавить книгу» | All |
| `/books/:id` | Детали книги, экземпляры, «Взять»/«В очередь» | All |
| `/my-loans` | Мои выдачи: статус-бейджи (в т.ч. CANCELLED), «Вернуть», «Отменить» | READER |
| `/my-queue` | Мои позиции в очередях, «Покинуть», «Забрать» | READER |
| `/profile` | Профиль, смена пароля | All |
| `/librarian` | Панель библиотекаря: выдачи, просроченные, отчёт с периодом + «Скачать CSV» | LIBR+MOD |
| `/admin` | Панель модератора: пользователи, роли, книги | MOD |

---

## 6. Инфраструктура

- **Миграции**: Umzug, файлы `backend/src/database/migrations/*.ts`, запуск `npm run db:migrate`. `sequelize.sync` не используется.
- **Демо-данные**: `npm run db:seed` — 6 пользователей (admin/librarian/reader + 3 читателя), 22 книги, ~47 экземпляров, 32 выдачи (ACTIVE/RETURNED/CANCELLED + просроченные), 3 записи очереди, журнал.
- **Тесты**: `npm test` (Jest + supertest, 32 кейса, БД `library`); `npx tsx scripts/parallel-loans.ts` — 10 параллельных выдач одного экземпляра → 1×201, 9×409.
