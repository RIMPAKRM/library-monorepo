import 'dotenv/config';
import { sequelize } from '@/config/database';
import { runMigrations } from '@/database/umzug';

/**
 * Apply schema migrations from src/database/migrations/.
 * Table changes go ONLY through these files — no sequelize.sync().
 */
export async function migrateDatabase(): Promise<void> {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connection established');

    const executed = await runMigrations(sequelize);

    if (executed.length === 0) {
      console.log('✅ Database is already up to date (no pending migrations)');
    } else {
      console.log(`✅ Applied ${executed.length} migration(s):`);
      for (const migration of executed) {
        console.log(`   - ${migration.name}`);
      }
    }

    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

migrateDatabase();
