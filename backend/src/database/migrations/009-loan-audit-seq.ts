import { DataTypes, QueryInterface } from 'sequelize';

/**
 * Monotonically increasing sequence for stable chronological ordering
 * of journal entries. created_at has only second precision in MySQL, so
 * two entries written within the same second sort randomly without it.
 */
export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(
    'ALTER TABLE `loan_audit_log` ADD COLUMN `seq` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE',
  );
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.removeColumn('loan_audit_log', 'seq');
}
