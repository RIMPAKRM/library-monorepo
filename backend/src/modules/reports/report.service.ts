import { QueryTypes } from 'sequelize';
import { sequelize } from '@/config/database';

export interface IReportRow {
  bookId: string;
  title: string;
  author: string;
  loansCount: number;
  cancelledCount: number;
}

export interface IReportParams {
  /** Inclusive lower bound (YYYY-MM-DD). */
  from?: Date;
  /** Exclusive upper bound — internally computed as `to + 1 day`. */
  toExclusive?: Date;
}

export class ReportService {
  /**
   * Loans per book for the selected period.
   * One SQL query with GROUP BY — no per-book loops in code.
   * `loansCount` — loans created in the period, `cancelledCount` — how many
   * of them ended up cancelled.
   */
  async getLoansReport(params: IReportParams): Promise<IReportRow[]> {
    const from = params.from ?? new Date('1970-01-01T00:00:00.000Z');
    const toExclusive = params.toExclusive ?? new Date('2100-01-01T00:00:00.000Z');

    const rows = await sequelize.query<IReportRow>(
      `SELECT
         b.id AS bookId,
         b.title AS title,
         b.author AS author,
         COUNT(l.id) AS loansCount,
         SUM(CASE WHEN l.status = 'CANCELLED' THEN 1 ELSE 0 END) AS cancelledCount
       FROM books b
       LEFT JOIN book_copies c ON c.book_id = b.id
       LEFT JOIN loans l
         ON l.copy_id = c.id
        AND l.loaned_at >= :from
        AND l.loaned_at < :toExclusive
       GROUP BY b.id, b.title, b.author
       ORDER BY loansCount DESC, b.title ASC`,
      {
        type: QueryTypes.SELECT,
        replacements: { from, toExclusive },
      },
    );

    return rows;
  }

  /** Render report rows as CSV (UTF-8 with BOM so Excel opens it correctly). */
  toCsv(rows: IReportRow[]): string {
    const escape = (value: string): string => `"${value.replace(/"/g, '""')}"`;

    const lines = ['book_id,title,author,loans_count,cancelled_count'];
    for (const row of rows) {
      lines.push(
        [row.bookId, escape(row.title), escape(row.author), row.loansCount, row.cancelledCount].join(','),
      );
    }

    return `﻿${lines.join('\r\n')}`;
  }
}

export const reportService = new ReportService();
