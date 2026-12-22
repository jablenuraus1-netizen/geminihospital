import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { requireRoles } from '../middleware/rbac.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { leaveRequestSchema, leaveReviewSchema } from '../validators/phase1.validators';

const router = Router();
router.use(authenticate);

router.get('/', async (_req, res) => {
  const items = await prisma.leaveRequest.findMany({
    orderBy: { createdAt: 'desc' },
    include: { employee: { select: { firstName: true, lastName: true, employeeCode: true, designation: true } } },
  });
  return ok(res, items);
});

router.get('/balances/:employeeId', async (req, res) => {
  const balances = await prisma.leaveBalance.findMany({ where: { employeeId: String(req.params.employeeId) } });
  return ok(res, balances);
});

router.post('/', validateBody(leaveRequestSchema), async (req: AuthRequest, res) => {
  const start = new Date(req.body.startDate);
  const end = new Date(req.body.endDate);
  const days = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86400000) + 1);
  const created = await prisma.leaveRequest.create({
    data: { employeeId: req.body.employeeId, leaveType: req.body.leaveType, startDate: start, endDate: end, days, reason: req.body.reason },
  });
  await writeAudit(req, 'CREATE', 'LeaveRequest', created.id, null, created);
  return ok(res, created, 201);
});

router.patch('/:id/review', requireRoles('ADMIN', 'HR'), validateBody(leaveReviewSchema), async (req: AuthRequest, res) => {
  const existing = await prisma.leaveRequest.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) return fail(res, 'Leave request not found', 404);
  const updated = await prisma.leaveRequest.update({
    where: { id: String(req.params.id) },
    data: { status: req.body.status, reviewNote: req.body.reviewNote, approverId: req.user!.userId },
  });
  await writeAudit(req, 'UPDATE', 'LeaveRequest', updated.id, existing, updated);
  return ok(res, updated);
});

export default router;
