import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { loanService } from '@/modules/loans/loan.service';
import { LoanStatus } from '@/modules/loans/loan.model';
import { ForbiddenError } from '@/shared/exceptions/AppError';
import { UserRole } from '@/modules/users/user.model';

const createLoanSchema = z.object({
  copyId: z.string().uuid('Invalid copy ID'),
  // Optional target user — only librarians/moderators may issue on behalf of a reader.
  userId: z.string().uuid('Invalid user ID').optional(),
});

export class LoanController {
  /** Create loan - borrow a book (reader), or issue on behalf (librarian/moderator) */
  async createLoan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = createLoanSchema.parse(req.body);
      const userId = (req as any).user?.userId;
      const userRole = (req as any).user?.role;

      if (!userId) {
        throw new Error('User not authenticated');
      }

      if (data.userId && data.userId !== userId && userRole === UserRole.READER) {
        throw new ForbiddenError('Readers can only request loans for themselves');
      }

      const targetUserId =
        data.userId && userRole !== UserRole.READER ? data.userId : userId;

      const result = await loanService.createLoan({ copyId: data.copyId, userId: targetUserId }, userId);

      res.status(201).json({
        success: true,
        data: result.loan,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  }

  /** Return a book */
  async returnLoan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: loanId } = req.params;
      const userId = (req as any).user?.userId;

      if (!userId) {
        throw new Error('User not authenticated');
      }

      // Readers can only return their own loans. Librarians and moderators
      // can return any loan on behalf of a reader. The actor id is passed
      // either way so the journal records who performed the return.
      const result = await loanService.returnLoan(loanId, userId);

      res.json({
        success: true,
        data: result.loan,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  }

  /** Cancel a loan (reader cancels own; staff cancels any) */
  async cancelLoan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: loanId } = req.params;
      const userId = (req as any).user?.userId;

      if (!userId) {
        throw new Error('User not authenticated');
      }

      const result = await loanService.cancelLoan(loanId, userId);

      res.json({
        success: true,
        data: result.loan,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  }

  /** Get loan status history (librarian/moderator) */
  async getLoanHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: loanId } = req.params;
      const entries = await loanService.getLoanHistory(loanId);

      res.json({
        success: true,
        data: entries,
      });
    } catch (error) {
      next(error);
    }
  }

  /** Get my loans (reader) */
  async getMyLoans(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const params = {
        page: parseInt(req.query.page as string) || 1,
        limit: Math.min(parseInt(req.query.limit as string) || 20, 100),
        status: req.query.status as LoanStatus,
        userId,
      };

      const result = await loanService.getMyLoans(userId, params);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /** Get all loans (librarian/moderator) */
  async getLoans(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const params = {
        page: parseInt(req.query.page as string) || 1,
        limit: Math.min(parseInt(req.query.limit as string) || 20, 100),
        userId: req.query.userId as string,
        copyId: req.query.copyId as string,
        status: req.query.status as LoanStatus,
        overdue: req.query.overdue === 'true',
      };

      const result = await loanService.getLoans(params);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /** Get overdue loans (librarian/moderator) */
  async getOverdueLoans(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const loans = await loanService.getOverdueLoans();

      res.json({
        success: true,
        data: loans,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const loanController = new LoanController();