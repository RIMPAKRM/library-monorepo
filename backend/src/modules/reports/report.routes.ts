import { Router } from 'express';
import { reportController } from '@/modules/reports/report.controller';
import { authMiddleware, requireRole } from '@/modules/auth/auth.middleware';
import { UserRole } from '@/modules/users/user.model';

const router = Router();

router.use(authMiddleware);

// Reports - librarian/moderator only
router.get('/', requireRole(UserRole.LIBRARIAN, UserRole.MODERATOR), reportController.getLoansReport);

export { router as reportRoutes };
