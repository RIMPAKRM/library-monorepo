import { DataTypes, QueryInterface, Sequelize } from 'sequelize';

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.createTable('loans', {
    id: {
      type: DataTypes.UUID,
      defaultValue: Sequelize.literal('(UUID())'),
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    },
    copy_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'book_copies', key: 'id' },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    },
    loaned_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    due_date: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    returned_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('ACTIVE', 'RETURNED', 'OVERDUE', 'LOST'),
      allowNull: false,
      defaultValue: 'ACTIVE',
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  });

  await queryInterface.addIndex('loans', ['user_id'], { name: 'loans_user_id_idx' });
  await queryInterface.addIndex('loans', ['copy_id'], { name: 'loans_copy_id_idx' });
  await queryInterface.addIndex('loans', ['status'], { name: 'loans_status_idx' });
  await queryInterface.addIndex('loans', ['due_date'], { name: 'loans_due_date_idx' });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.dropTable('loans');
}
