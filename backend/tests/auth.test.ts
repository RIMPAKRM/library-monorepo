import { UserRole } from '@/modules/users/user.model';
import { api, authHeader, closeDatabase, createUser, loginAs, resetDatabase } from './helpers';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

describe('Auth', () => {
  it('registers a new reader and returns tokens', async () => {
    const res = await api().post('/api/auth/register').send({
      email: 'new@library.com',
      password: 'password123',
      firstName: 'Новый',
      lastName: 'Читатель',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.user.role).toBe(UserRole.READER);
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('rejects duplicate registration with 409', async () => {
    await api().post('/api/auth/register').send({
      email: 'dup@library.com',
      password: 'password123',
      firstName: 'Первый',
      lastName: 'Пользователь',
    });

    const res = await api().post('/api/auth/register').send({
      email: 'dup@library.com',
      password: 'password123',
      firstName: 'Второй',
      lastName: 'Пользователь',
    });

    expect(res.status).toBe(409);
  });

  it('logs in with correct credentials', async () => {
    await createUser({ email: 'login@library.com' });
    const token = await loginAs('login@library.com');
    expect(token).toBeTruthy();
  });

  it('rejects wrong password with 401', async () => {
    await createUser({ email: 'wrong@library.com' });
    const res = await api()
      .post('/api/auth/login')
      .send({ email: 'wrong@library.com', password: 'bad-password' });
    expect(res.status).toBe(401);
  });

  it('rejects requests without token with 401', async () => {
    const res = await api().get('/api/loans/my');
    expect(res.status).toBe(401);
  });

  it('rejects a reader from moderator-only endpoints with 403', async () => {
    const reader = await createUser({ email: 'reader@library.com', role: UserRole.READER });
    const token = await loginAs(reader.email);

    const res = await api().get('/api/users').set(authHeader(token));
    expect(res.status).toBe(403);
  });
});
