import { DataTypes, QueryInterface, Sequelize } from 'sequelize';

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.createTable('book_copies', {
    id: {
      type: DataTypes.UUID,
      defaultValue: Sequelize.literal('(UUID())'),
      primaryKey: true,
    },
    book_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'books', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    inventory_number: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    status: {
      type: DataTypes.ENUM('AVAILABLE', 'BORROWED', 'RESERVED', 'LOST'),
      allowNull: false,
      defaultValue: 'AVAILABLE',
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

  await queryInterface.addIndex('book_copies', ['book_id'], { name: 'book_copies_book_id_idx' });
  await queryInterface.addIndex('book_copies', ['status'], { name: 'book_copies_status_idx' });
  await queryInterface.addIndex('book_copies', ['inventory_number'], {
    name: 'book_copies_inventory_number_idx',
    unique: true,
  });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.dropTable('book_copies');
}
