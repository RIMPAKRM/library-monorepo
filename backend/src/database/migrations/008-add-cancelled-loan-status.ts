import { DataTypes, QueryInterface } from 'sequelize';

const WITH_CANCELLED = ['ACTIVE', 'RETURNED', 'OVERDUE', 'LOST', 'CANCELLED'];
const WITHOUT_CANCELLED = ['ACTIVE', 'RETURNED', 'OVERDUE', 'LOST'];

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.changeColumn('loans', 'status', {
    type: DataTypes.ENUM(...WITH_CANCELLED),
    allowNull: false,
    defaultValue: 'ACTIVE',
  });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(
    `UPDATE loans SET status = 'ACTIVE' WHERE status = 'CANCELLED'`,
  );
  await queryInterface.changeColumn('loans', 'status', {
    type: DataTypes.ENUM(...WITHOUT_CANCELLED),
    allowNull: false,
    defaultValue: 'ACTIVE',
  });
}
