import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { shiftSchema } from '../validators/phase1.validators';

const router = Router();
router.use(authenticate);

router.get('/', async (_req, res) => {
  const items = await prisma.shift.findMany({
    orderBy: { date: 'asc' },
    take: 100,
    include: { employee: { select: { firstName: true, lastName: true, employeeCode: true, designation: true } } },
  });
  return ok(res, items);
});

router.post('/', validateBody(shiftSchema), async (req: AuthRequest, res) => {
  const date = new Date(req.body.date);
  date.setHours(0, 0, 0, 0);
  const conflict = await prisma.shift.findFirst({
    where: { employeeId: req.body.employeeId, date, shiftType: req.body.shiftType, status: 'SCHEDULED' },
  });
  if (conflict) return fail(res, 'Shift conflict: employee already assigned to this shift type on this date', 409);
  const created = await prisma.shift.create({ data: { ...req.body, date } });
  await writeAudit(req, 'CREATE', 'Shift', created.id, null, created);
  return ok(res, created, 201);
});

router.delete('/:id', async (req: AuthRequest, res) => {
  await prisma.shift.delete({ where: { id: String(req.params.id) } });
  await writeAudit(req, 'DELETE', 'Shift', String(req.params.id));
  return ok(res, { deleted: true });
});

export default router;
