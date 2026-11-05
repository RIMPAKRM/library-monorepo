import { LoanStatus } from '@/modules/loans/loan.model';
import { ConflictError } from '@/shared/exceptions/AppError';

/**
 * Single source of truth for allowed loan status transitions.
 * Every status change in the loan module MUST go through assertLoanTransition()
 * so that invalid transitions are rejected with HTTP 409.
 */
export const LOAN_STATUS_TRANSITIONS: Record<LoanStatus, LoanStatus[]> = {
  [LoanStatus.ACTIVE]: [LoanStatus.RETURNED, LoanStatus.OVERDUE, LoanStatus.CANCELLED, LoanStatus.LOST],
  [LoanStatus.OVERDUE]: [LoanStatus.RETURNED, LoanStatus.LOST],
  [LoanStatus.RETURNED]: [],
  [LoanStatus.CANCELLED]: [],
  [LoanStatus.LOST]: [],
};

/** Check that a status transition is allowed; throws 409 Conflict otherwise. */
export function assertLoanTransition(from: LoanStatus, to: LoanStatus): void {
  const allowed = LOAN_STATUS_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new ConflictError(`Cannot change loan status from ${from} to ${to}`);
  }
}
