import { UserRole } from '@/modules/users/user.model';
import { api, authHeader, closeDatabase, createBook, createUser, loginAs, resetDatabase } from './helpers';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

describe('Books', () => {
  it('finds «Война и мир» by searching «война» (MySQL LIKE)', async () => {
    const user = await createUser({ email: 'r@library.com' });
    const token = await loginAs(user.email);

    await createBook({ title: 'Война и мир', author: 'Лев Толстой', isbn: '978-5-01-000001-1' });
    await createBook({ title: 'Анна Каренина', author: 'Лев Толстой', isbn: '978-5-01-000002-8' });

    const res = await api()
      .get('/api/books')
      .query({ search: 'война' })
      .set(authHeader(token));

    expect(res.status).toBe(200);
    const titles = res.body.data.data.map((b: { title: string }) => b.title);
    expect(titles).toContain('Война и мир');
    expect(titles).not.toContain('Анна Каренина');
  });

  it('paginates the catalog', async () => {
    const user = await createUser({ email: 'r@library.com' });
    const token = await loginAs(user.email);

    for (let i = 0; i < 25; i++) {
      await createBook({ title: `Книга ${String(i).padStart(2, '0')}` });
    }

    const res = await api()
      .get('/api/books')
      .query({ page: 2, limit: 10 })
      .set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body.data.data.length).toBe(10);
    expect(res.body.data.total).toBe(25);
    expect(res.body.data.totalPages).toBe(3);
  });

  it('forbids readers from creating books (403)', async () => {
    const reader = await createUser({ email: 'r@library.com', role: UserRole.READER });
    const token = await loginAs(reader.email);

    const res = await api()
      .post('/api/books')
      .set(authHeader(token))
      .send({ title: 'Хакерская книга', author: 'Злодей' });

    expect(res.status).toBe(403);
  });

  it('lets librarians create books (201)', async () => {
    const librarian = await createUser({ email: 'lib@library.com', role: UserRole.LIBRARIAN });
    const token = await loginAs(librarian.email);

    const res = await api()
      .post('/api/books')
      .set(authHeader(token))
      .send({ title: 'Новая книга', author: 'Автор', isbn: '978-5-01-000003-5', copiesCount: 2 });

    expect(res.status).toBe(201);
    expect(res.body.data.title).toBe('Новая книга');
  });
});
