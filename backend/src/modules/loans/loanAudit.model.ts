import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '@/config/database';
import { User } from '@/modules/users/user.model';
import { Loan, LoanStatus } from '@/modules/loans/loan.model';

/**
 * Action journal entry: who changed which loan's status, when,
 * and from which status to which status. Rows are always written
 * inside the same transaction as the status change itself.
 */
export interface ILoanAuditAttributes {
  id: string;
  seq: number;
  loanId: string;
  changedById: string;
  oldStatus: LoanStatus | null;
  newStatus: LoanStatus;
  createdAt: Date;
}

interface ILoanAuditCreationAttributes extends Optional<ILoanAuditAttributes, 'id' | 'seq' | 'createdAt' | 'oldStatus'> {}

export class LoanAuditEntry extends Model<ILoanAuditAttributes, ILoanAuditCreationAttributes> implements ILoanAuditAttributes {
  declare id: string;
  declare seq: number;
  declare loanId: string;
  declare changedById: string;
  declare oldStatus: LoanStatus | null;
  declare newStatus: LoanStatus;
  declare createdAt: Date;

  // Associations
  public readonly loan?: Loan;
  public readonly changedBy?: User;
}

LoanAuditEntry.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    seq: {
      type: DataTypes.BIGINT.UNSIGNED,
      autoIncrement: true,
      unique: true,
      field: 'seq',
    },
    loanId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'loan_id',
      references: { model: 'loans', key: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    changedById: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'changed_by_id',
      references: { model: 'users', key: 'id' },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    },
    oldStatus: {
      type: DataTypes.ENUM(...Object.values(LoanStatus)),
      allowNull: true,
      field: 'old_status',
    },
    newStatus: {
      type: DataTypes.ENUM(...Object.values(LoanStatus)),
      allowNull: false,
      field: 'new_status',
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'created_at',
    },
  },
  {
    sequelize,
    tableName: 'loan_audit_log',
    modelName: 'LoanAuditEntry',
    updatedAt: false,
    indexes: [
      { fields: ['loan_id'] },
      { fields: ['changed_by_id'] },
      { fields: ['created_at'] },
    ],
  }
);

// Associations
LoanAuditEntry.belongsTo(Loan, { foreignKey: 'loanId', as: 'loan' });
LoanAuditEntry.belongsTo(User, { foreignKey: 'changedById', as: 'changedBy' });
Loan.hasMany(LoanAuditEntry, { foreignKey: 'loanId', as: 'auditEntries' });
