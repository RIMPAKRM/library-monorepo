import { UserRole } from '@/modules/users/user.model';
import { Loan } from '@/modules/loans/loan.model';
import { Op } from 'sequelize';
import {
  api,
  authHeader,
  closeDatabase,
  createBook,
  createCopy,
  createUser,
  loginAs,
  resetDatabase,
} from './helpers';

let librarianToken: string;
let readerToken: string;
let readerId: string;

beforeEach(async () => {
  await resetDatabase();

  const librarian = await createUser({
    email: 'lib@library.com',
    firstName: 'Иван',
    lastName: 'Библиотекарь',
    role: UserRole.LIBRARIAN,
  });
  librarianToken = await loginAs(librarian.email);

  const reader = await createUser({ email: 'r@library.com' });
  readerId = reader.id;
  readerToken = await loginAs(reader.email);
});

afterAll(async () => {
  await closeDatabase();
});

describe('Reports', () => {
  it('returns loans/cancels per book for the period — numbers match the DB', async () => {
    const book = await createBook({ title: 'Отчётная книга' });
    const copy = await createCopy(book.id);

    // one active loan + one cancelled loan for the same book
    const loan = (
      await api().post('/api/loans').set(authHeader(readerToken)).send({ copyId: copy.id })
    ).body.data;
    const copy2 = await createCopy(book.id);
    const loan2 = (
      await api().post('/api/loans').set(authHeader(readerToken)).send({ copyId: copy2.id })
    ).body.data;
    await api().patch(`/api/loans/${loan2.id}/cancel`).set(authHeader(readerToken));

    const today = new Date().toISOString().slice(0, 10);
    const res = await api()
      .get('/api/reports')
      .query({ from: '2020-01-01', to: today })
      .set(authHeader(librarianToken));

    expect(res.status).toBe(200);
    const row = res.body.data.find((r: { bookId: string }) => r.bookId === book.id);
    expect(row).toBeTruthy();
    expect(Number(row.loansCount)).toBe(2);
    expect(Number(row.cancelledCount)).toBe(1);

    // sanity check against the database itself
    const dbCount = await Loan.count({ where: { loanedAt: { [Op.gte]: new Date('2020-01-01') } } });
    expect(dbCount).toBe(2);
  });

  it('exports the report as CSV with header and data rows', async () => {
    const book = await createBook({ title: 'CSV книга' });
    const copy = await createCopy(book.id);
    await api().post('/api/loans').set(authHeader(readerToken)).send({ copyId: copy.id });

    const res = await api()
      .get('/api/reports')
      .query({ export: 'csv' })
      .set(authHeader(librarianToken))
      .buffer(true)
      .parse((r, cb) => {
        const chunks: Buffer[] = [];
        r.on('data', (c: Buffer) => chunks.push(c));
        r.on('end', () => cb(null, Buffer.concat(chunks).toString('utf-8')));
      });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    const csv = res.body as string;
    expect(csv).toContain('book_id,title,author,loans_count,cancelled_count');
    expect(csv).toContain('CSV книга');
  });

  it('forbids readers from accessing reports — 403', async () => {
    const res = await api().get('/api/reports').set(authHeader(readerToken));
    expect(res.status).toBe(403);
  });
});
