/**
 * Test environment variables — set BEFORE any src module is imported
 * (env.ts reads process.env at module load time).
 */
process.env.NODE_ENV = 'test';
process.env.PORT = '0';
process.env.DB_HOST = process.env.DB_HOST || 'localhost';
process.env.DB_PORT = process.env.DB_PORT || '3306';
process.env.DB_NAME = process.env.DB_NAME_TEST || 'library';
process.env.DB_USER = process.env.DB_USER || 'library_user';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'secret';
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.JWT_ACCESS_EXPIRES = '15m';
process.env.JWT_REFRESH_EXPIRES = '7d';
