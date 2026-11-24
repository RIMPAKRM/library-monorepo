import { DataTypes, QueryInterface, Sequelize } from 'sequelize';

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.createTable('loan_audit_log', {
    id: {
      type: DataTypes.UUID,
      defaultValue: Sequelize.literal('(UUID())'),
      primaryKey: true,
    },
    loan_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'loans', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    changed_by_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    },
    old_status: {
      type: DataTypes.ENUM('ACTIVE', 'RETURNED', 'OVERDUE', 'LOST', 'CANCELLED'),
      allowNull: true,
    },
    new_status: {
      type: DataTypes.ENUM('ACTIVE', 'RETURNED', 'OVERDUE', 'LOST', 'CANCELLED'),
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  });

  await queryInterface.addIndex('loan_audit_log', ['loan_id'], { name: 'loan_audit_log_loan_id_idx' });
  await queryInterface.addIndex('loan_audit_log', ['changed_by_id'], {
    name: 'loan_audit_log_changed_by_id_idx',
  });
  await queryInterface.addIndex('loan_audit_log', ['created_at'], {
    name: 'loan_audit_log_created_at_idx',
  });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.dropTable('loan_audit_log');
}
