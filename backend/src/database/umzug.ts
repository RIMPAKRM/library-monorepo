import { QueryInterface, Sequelize } from 'sequelize';
import { Umzug, SequelizeStorage } from 'umzug';
import { migrationList } from '@/database/migrations';

/** Create a migrator bound to a Sequelize instance (any database). */
export function createMigrator(sequelize: Sequelize): Umzug<QueryInterface> {
  return new Umzug<QueryInterface>({
    migrations: migrationList,
    context: sequelize.getQueryInterface(),
    storage: new SequelizeStorage({ sequelize }),
    logger: console,
  });
}

/** Apply all pending migrations on the given connection. */
export async function runMigrations(sequelize: Sequelize) {
  return createMigrator(sequelize).up();
}
