import { QueryInterface } from 'sequelize';
import { MigrationParams } from 'umzug';

import * as m001 from '@/database/migrations/001-create-users';
import * as m002 from '@/database/migrations/002-create-books';
import * as m003 from '@/database/migrations/003-create-book-copies';
import * as m004 from '@/database/migrations/004-create-loans';
import * as m005 from '@/database/migrations/005-create-queue';
import * as m006 from '@/database/migrations/006-create-refresh-tokens';
import * as m007 from '@/database/migrations/007-create-loan-audit-log';
import * as m008 from '@/database/migrations/008-add-cancelled-loan-status';
import * as m009 from '@/database/migrations/009-loan-audit-seq';

interface IMigrationModule {
  up(queryInterface: QueryInterface): Promise<void>;
  down(queryInterface: QueryInterface): Promise<void>;
}

const wrap = (name: string, migration: IMigrationModule) => ({
  name,
  up: async ({ context }: MigrationParams<QueryInterface>) => migration.up(context),
  down: async ({ context }: MigrationParams<QueryInterface>) => migration.down(context),
});

/** Ordered migration list — applied by Umzug via `db:migrate`. */
export const migrationList = [
  wrap('001-create-users', m001),
  wrap('002-create-books', m002),
  wrap('003-create-book-copies', m003),
  wrap('004-create-loans', m004),
  wrap('005-create-queue', m005),
  wrap('006-create-refresh-tokens', m006),
  wrap('007-create-loan-audit-log', m007),
  wrap('008-add-cancelled-loan-status', m008),
  wrap('009-loan-audit-seq', m009),
];
