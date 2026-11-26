import { Request, Response, NextFunction } from 'express';
import { reportService } from '@/modules/reports/report.service';
import { ValidationError } from '@/shared/exceptions/AppError';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseDateParam(value: unknown, name: string): Date | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (typeof value !== 'string' || !DATE_RE.test(value) || Number.isNaN(Date.parse(value))) {
    throw new ValidationError('Invalid date format', [
      { field: name, message: 'Expected YYYY-MM-DD' },
    ]);
  }
  return new Date(`${value}T00:00:00.000Z`);
}

export class ReportController {
  /**
   * GET /api/reports?from=YYYY-MM-DD&to=YYYY-MM-DD&export=csv
   * `to` is inclusive for the whole day.
   */
  async getLoansReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const from = parseDateParam(req.query.from, 'from');
      const to = parseDateParam(req.query.to, 'to');

      const toExclusive = to ? new Date(to.getTime() + 24 * 60 * 60 * 1000) : undefined;

      const rows = await reportService.getLoansReport({ from, toExclusive });

      if (req.query.export === 'csv') {
        const fromPart = req.query.from || 'all';
        const toPart = req.query.to || 'all';
        res
          .status(200)
          .set({
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="loans-report-${fromPart}-${toPart}.csv"`,
          })
          .send(reportService.toCsv(rows));
        return;
      }

      res.json({
        success: true,
        data: rows,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const reportController = new ReportController();
