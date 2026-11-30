/**
 * Jest global setup: verify that the MySQL test database is reachable.
 * Schema is applied by the suites themselves via Umzug migrations.
 */
const path = require('path');
const mysql = require('mysql2/promise');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

module.exports = async function globalSetup() {
  const host = process.env.DB_HOST || 'localhost';
  const port = parseInt(process.env.DB_PORT || '3306', 10);
  const user = process.env.DB_USER || 'library_user';
  const password = process.env.DB_PASSWORD || 'secret';
  const database = process.env.DB_NAME_TEST || process.env.DB_NAME || 'library';

  // WARNING: tests truncate all tables in this database.
  const connection = await mysql.createConnection({ host, port, user, password, database });
  await connection.ping();
  await connection.end();

  console.log(`\n✅ Test database "${database}" is reachable`);
};
