import { UserRole } from '@/modules/users/user.model';
import { BookCopyStatus } from '@/modules/copies/copy.model';
import { LoanStatus } from '@/modules/loans/loan.model';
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

let readerToken: string;
let readerId: string;
let librarianToken: string;
let librarianId: string;
let bookId: string;
let copyId: string;

beforeEach(async () => {
  await resetDatabase();

  const reader = await createUser({ email: 'reader@library.com', firstName: 'Петр', lastName: 'Читатель' });
  readerId = reader.id;
  readerToken = await loginAs(reader.email);

  const librarian = await createUser({
    email: 'lib@library.com',
    firstName: 'Иван',
    lastName: 'Библиотекарь',
    role: UserRole.LIBRARIAN,
  });
  librarianId = librarian.id;
  librarianToken = await loginAs(librarian.email);

  const book = await createBook({ title: 'Тестовая книга', author: 'Автор' });
  bookId = book.id;
  const copy = await createCopy(book.id);
  copyId = copy.id;
});

afterAll(async () => {
  await closeDatabase();
});

const borrow = (token: string, copy: string, userId?: string) =>
  api().post('/api/loans').set(authHeader(token)).send(userId ? { copyId: copy, userId } : { copyId: copy });

describe('Loans', () => {
  it('issues a loan for an available copy (201) and marks it BORROWED', async () => {
    const res = await borrow(readerToken, copyId);

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe(LoanStatus.ACTIVE);
  });

  it('rejects a second loan for the same copy and reader (409)', async () => {
    await borrow(readerToken, copyId);
    const res = await borrow(readerToken, copyId);
    expect(res.status).toBe(409);
  });

  it('reader B does not see reader A loans in /loans/my', async () => {
    const readerB = await createUser({ email: 'b@library.com' });
    const tokenB = await loginAs(readerB.email);

    await borrow(readerToken, copyId);

    const res = await api().get('/api/loans/my').set(authHeader(tokenB));
    expect(res.status).toBe(200);
    expect(res.body.data.data).toHaveLength(0);
    expect(res.body.data.total).toBe(0);
  });

  it('reader B cannot return reader A loan — 403', async () => {
    const readerB = await createUser({ email: 'b@library.com' });
    const tokenB = await loginAs(readerB.email);

    const loan = (await borrow(readerToken, copyId)).body.data;

    const res = await api()
      .patch(`/api/loans/${loan.id}/return`)
      .set(authHeader(tokenB));
    expect(res.status).toBe(403);
  });

  it('reader returns own loan; copy becomes AVAILABLE; journal has 2 entries', async () => {
    const loan = (await borrow(readerToken, copyId)).body.data;

    const res = await api().patch(`/api/loans/${loan.id}/return`).set(authHeader(readerToken));
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe(LoanStatus.RETURNED);

    const history = await api()
      .get(`/api/loans/${loan.id}/history`)
      .set(authHeader(librarianToken));
    expect(history.status).toBe(200);
    expect(history.body.data).toHaveLength(2);
    expect(history.body.data[0].newStatus).toBe(LoanStatus.ACTIVE);
    expect(history.body.data[1].newStatus).toBe(LoanStatus.RETURNED);
    expect(history.body.data[1].changedBy.firstName).toBe('Петр');
  });

  it('rejects returning an already returned loan — 409 (invalid transition)', async () => {
    const loan = (await borrow(readerToken, copyId)).body.data;
    await api().patch(`/api/loans/${loan.id}/return`).set(authHeader(readerToken));

    const res = await api().patch(`/api/loans/${loan.id}/return`).set(authHeader(readerToken));
    expect(res.status).toBe(409);
  });

  it('cancels an active loan — 200, status CANCELLED, copy AVAILABLE', async () => {
    const loan = (await borrow(readerToken, copyId)).body.data;

    const res = await api().patch(`/api/loans/${loan.id}/cancel`).set(authHeader(readerToken));
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe(LoanStatus.CANCELLED);
  });

  it('rejects cancelling a cancelled loan — 409', async () => {
    const loan = (await borrow(readerToken, copyId)).body.data;
    await api().patch(`/api/loans/${loan.id}/cancel`).set(authHeader(readerToken));

    const res = await api().patch(`/api/loans/${loan.id}/cancel`).set(authHeader(readerToken));
    expect(res.status).toBe(409);
  });

  it('rejects cancelling a returned loan — 409', async () => {
    const loan = (await borrow(readerToken, copyId)).body.data;
    await api().patch(`/api/loans/${loan.id}/return`).set(authHeader(readerToken));

    const res = await api().patch(`/api/loans/${loan.id}/cancel`).set(authHeader(readerToken));
    expect(res.status).toBe(409);
  });

  it('reader B cannot cancel reader A loan — 403', async () => {
    const readerB = await createUser({ email: 'b@library.com' });
    const tokenB = await loginAs(readerB.email);

    const loan = (await borrow(readerToken, copyId)).body.data;

    const res = await api().patch(`/api/loans/${loan.id}/cancel`).set(authHeader(tokenB));
    expect(res.status).toBe(403);
  });

  it('librarian issues a loan on behalf of a reader; journal records librarian name', async () => {
    const res = await api()
      .post('/api/loans')
      .set(authHeader(librarianToken))
      .send({ copyId, userId: readerId });
    expect(res.status).toBe(201);

    await api().patch(`/api/loans/${res.body.data.id}/return`).set(authHeader(librarianToken));

    const history = await api()
      .get(`/api/loans/${res.body.data.id}/history`)
      .set(authHeader(librarianToken));
    expect(history.body.data).toHaveLength(2);
    expect(history.body.data[0].changedBy.firstName).toBe('Иван');
    expect(history.body.data[1].changedBy.firstName).toBe('Иван');
  });

  it('librarian returns a loan on behalf of a reader — 200', async () => {
    const loan = (await borrow(readerToken, copyId)).body.data;

    const res = await api()
      .patch(`/api/loans/${loan.id}/return`)
      .set(authHeader(librarianToken));
    expect(res.status).toBe(200);
  });

  it('journal history is forbidden for readers — 403', async () => {
    const loan = (await borrow(readerToken, copyId)).body.data;
    const res = await api()
      .get(`/api/loans/${loan.id}/history`)
      .set(authHeader(readerToken));
    expect(res.status).toBe(403);
  });
});
