import { api, authHeader, closeDatabase, createBook, createCopy, createUser, loginAs, resetDatabase } from './helpers';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

describe('Concurrency', () => {
  it('only one of 10 simultaneous loans for the same copy succeeds (1×201, 9×409)', async () => {
    const reader = await createUser({ email: 'race@library.com' });
    const token = await loginAs(reader.email);

    const book = await createBook({ title: 'Одна книга' });
    const copy = await createCopy(book.id);

    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        api()
          .post('/api/loans')
          .set(authHeader(token))
          .send({ copyId: copy.id }),
      ),
    );

    const statuses = results.map((r) => r.status).sort();
    const created = statuses.filter((s) => s === 201).length;
    const conflicts = statuses.filter((s) => s === 409).length;

    expect(created).toBe(1);
    expect(conflicts).toBe(9);
  });
});
