import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { requireRoles } from '../middleware/rbac.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { departmentSchema } from '../validators/phase1.validators';

const router = Router();
router.use(authenticate);

router.get('/', async (_req, res) => {
  const items = await prisma.department.findMany({
    where: { deletedAt: null },
    include: { _count: { select: { employees: true } } },
    orderBy: { name: 'asc' },
  });
  return ok(res, items);
});

router.post('/', requireRoles('ADMIN', 'HR'), validateBody(departmentSchema), async (req: AuthRequest, res) => {
  const created = await prisma.department.create({ data: req.body });
  await writeAudit(req, 'CREATE', 'Department', created.id, null, created);
  return ok(res, created, 201);
});

router.patch('/:id', requireRoles('ADMIN', 'HR'), async (req: AuthRequest, res) => {
  const before = await prisma.department.findUnique({ where: { id: String(req.params.id) } });
  if (!before) return fail(res, 'Department not found', 404);
  const updated = await prisma.department.update({ where: { id: String(req.params.id) }, data: req.body });
  await writeAudit(req, 'UPDATE', 'Department', updated.id, before, updated);
  return ok(res, updated);
});

router.delete('/:id', requireRoles('ADMIN', 'HR'), async (req: AuthRequest, res) => {
  await prisma.department.update({ where: { id: String(req.params.id) }, data: { deletedAt: new Date(), isActive: false } });
  await writeAudit(req, 'DELETE', 'Department', String(req.params.id));
  return ok(res, { deleted: true });
});

export default router;
