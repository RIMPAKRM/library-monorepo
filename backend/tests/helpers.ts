import request from 'supertest';
import { sequelize } from '@/config/database';
import { runMigrations } from '@/database/umzug';
import { User, UserRole } from '@/modules/users/user.model';
import { Book } from '@/modules/books/book.model';
import { BookCopy, BookCopyStatus } from '@/modules/copies/copy.model';
import { app } from '@/index';
import bcrypt from 'bcryptjs';

export const api = () => request(app);

let passwordHash: string | null = null;
async function hash(): Promise<string> {
  if (!passwordHash) {
    passwordHash = await bcrypt.hash('password123', 10);
  }
  return passwordHash;
}

/** Apply migrations (idempotent) and wipe all tables. */
export async function resetDatabase(): Promise<void> {
  await runMigrations(sequelize);
  await sequelize.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const table of [
    'loan_audit_log',
    'queue',
    'loans',
    'book_copies',
    'books',
    'refresh_tokens',
    'users',
  ]) {
    await sequelize.query(`TRUNCATE TABLE \`${table}\``);
  }
  await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');
}

export async function closeDatabase(): Promise<void> {
  await sequelize.close();
}

export async function createUser(overrides: Partial<{
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
}> = {}): Promise<User> {
  return User.create({
    email: overrides.email ?? `user-${Math.random().toString(36).slice(2, 10)}@test.com`,
    firstName: overrides.firstName ?? 'Test',
    lastName: overrides.lastName ?? 'User',
    role: overrides.role ?? UserRole.READER,
    passwordHash: await hash(),
  });
}

export async function loginAs(email: string, password = 'password123'): Promise<string> {
  const res = await api().post('/api/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return res.body.data.accessToken as string;
}

export async function createBook(overrides: Partial<{
  title: string;
  author: string;
  isbn: string;
}> = {}): Promise<Book> {
  return Book.create({
    title: overrides.title ?? 'Тестовая книга',
    author: overrides.author ?? 'Тестовый автор',
    isbn: overrides.isbn,
    copiesCount: 0,
    availableCopiesCount: 0,
  });
}

let invSeq = 1;
export async function createCopy(
  bookId: string,
  status: BookCopyStatus = BookCopyStatus.AVAILABLE,
): Promise<BookCopy> {
  return BookCopy.create({
    bookId,
    inventoryNumber: `TEST-${String(invSeq++).padStart(4, '0')}`,
    status,
  });
}

export const authHeader = (token: string) => ({ Authorization: `Bearer ${token}` });
