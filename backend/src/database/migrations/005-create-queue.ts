import { DataTypes, QueryInterface, Sequelize } from 'sequelize';

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.createTable('queue', {
    id: {
      type: DataTypes.UUID,
      defaultValue: Sequelize.literal('(UUID())'),
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    book_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'books', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    position: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('WAITING', 'NOTIFIED', 'EXPIRED', 'FULFILLED', 'CANCELLED'),
      allowNull: false,
      defaultValue: 'WAITING',
    },
    notified_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: true,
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

  await queryInterface.addIndex('queue', ['user_id'], { name: 'queue_user_id_idx' });
  await queryInterface.addIndex('queue', ['book_id'], { name: 'queue_book_id_idx' });
  await queryInterface.addIndex('queue', ['status'], { name: 'queue_status_idx' });
  await queryInterface.addIndex('queue', ['book_id', 'status', 'position'], {
    name: 'queue_book_status_position_idx',
  });
  await queryInterface.addIndex('queue', ['user_id', 'book_id'], { name: 'queue_user_book_idx' });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.dropTable('queue');
}
