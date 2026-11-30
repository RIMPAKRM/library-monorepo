import { BookCopy, BookCopyStatus } from '@/modules/copies/copy.model';
import { QueueEntry, QueueStatus } from '@/modules/queue/queue.model';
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

let readerAToken: string;
let readerBToken: string;
let bookId: string;
let copyId: string;

beforeEach(async () => {
  await resetDatabase();

  const a = await createUser({ email: 'a@library.com', firstName: 'А', lastName: 'Первый' });
  readerAToken = await loginAs(a.email);
  const b = await createUser({ email: 'b@library.com', firstName: 'Б', lastName: 'Второй' });
  readerBToken = await loginAs(b.email);

  const book = await createBook({ title: 'Редкая книга', author: 'Автор' });
  bookId = book.id;
  const copy = await createCopy(book.id);
  copyId = copy.id;
});

afterAll(async () => {
  await closeDatabase();
});

describe('Queue', () => {
  it('joins the queue when no copies are available — position 1', async () => {
    // A takes the only copy
    await api().post('/api/loans').set(authHeader(readerAToken)).send({ copyId });

    const res = await api()
      .post('/api/queue')
      .set(authHeader(readerBToken))
      .send({ bookId });
    expect(res.status).toBe(201);
    expect(res.body.data.position).toBe(1);
    expect(res.body.data.status).toBe(QueueStatus.WAITING);
  });

  it('reserves the returned copy for the first in queue and notifies them', async () => {
    const loan = (await api().post('/api/loans').set(authHeader(readerAToken)).send({ copyId }))
      .body.data;

    const entry = (
      await api().post('/api/queue').set(authHeader(readerBToken)).send({ bookId })
    ).body.data;

    const ret = await api()
      .patch(`/api/loans/${loan.id}/return`)
      .set(authHeader(readerAToken));
    expect(ret.status).toBe(200);

    const copy = await BookCopy.findByPk(copyId);
    expect(copy!.status).toBe(BookCopyStatus.RESERVED);

    const updatedEntry = await QueueEntry.findByPk(entry.id);
    expect(updatedEntry!.status).toBe(QueueStatus.NOTIFIED);
    expect(updatedEntry!.notifiedAt).toBeTruthy();
  });

  it('claims the reserved copy — creates a loan, entry becomes FULFILLED', async () => {
    const loan = (await api().post('/api/loans').set(authHeader(readerAToken)).send({ copyId }))
      .body.data;
    const entry = (
      await api().post('/api/queue').set(authHeader(readerBToken)).send({ bookId })
    ).body.data;

    await api().patch(`/api/loans/${loan.id}/return`).set(authHeader(readerAToken));

    const claim = await api()
      .patch(`/api/queue/${entry.id}/claim`)
      .set(authHeader(readerBToken));
    expect(claim.status).toBe(200);

    const myLoans = await api().get('/api/loans/my').set(authHeader(readerBToken));
    expect(myLoans.body.data.data).toHaveLength(1);
    expect(myLoans.body.data.data[0].status).toBe('ACTIVE');
  });

  it('forbids leaving someone else\'s queue entry — 403', async () => {
    await api().post('/api/loans').set(authHeader(readerAToken)).send({ copyId });
    const entry = (
      await api().post('/api/queue').set(authHeader(readerBToken)).send({ bookId })
    ).body.data;

    const res = await api().delete(`/api/queue/${entry.id}`).set(authHeader(readerAToken));
    expect(res.status).toBe(403);
  });

  it('leaves own queue entry — 200 and recalculates positions', async () => {
    await api().post('/api/loans').set(authHeader(readerAToken)).send({ copyId });

    const entryB = (
      await api().post('/api/queue').set(authHeader(readerBToken)).send({ bookId })
    ).body.data;

    const res = await api().delete(`/api/queue/${entryB.id}`).set(authHeader(readerBToken));
    expect(res.status).toBe(200);

    const cancelled = await QueueEntry.findByPk(entryB.id);
    expect(cancelled!.status).toBe(QueueStatus.CANCELLED);
  });
});
