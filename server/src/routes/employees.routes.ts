import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { nextCode } from '../utils/codeGenerator';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { requireRoles } from '../middleware/rbac.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { sendSpreadsheet } from '../services/export.service';
import { employeeSchema } from '../validators/phase1.validators';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res) => {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 10)));
  const search = String(req.query.search ?? '').trim();
  const status = String(req.query.status ?? '').trim();
  const departmentId = String(req.query.departmentId ?? '').trim();

  const where = {
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(departmentId ? { departmentId } : {}),
    ...(search
      ? {
          OR: [
            { firstName: { contains: search } },
            { lastName: { contains: search } },
            { email: { contains: search } },
            { employeeCode: { contains: search } },
            { designation: { contains: search } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.employee.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { department: { select: { id: true, name: true } } },
    }),
    prisma.employee.count({ where }),
  ]);
  return ok(res, { items, total, page, limit, totalPages: Math.ceil(total / limit) });
});

router.get('/export/csv', requireRoles('ADMIN', 'HR'), async (_req, res) => {
  const rows = await prisma.employee.findMany({
    where: { deletedAt: null },
    include: { department: { select: { name: true } } },
  });
  sendSpreadsheet(
    res,
    rows.map((e) => ({
      Code: e.employeeCode,
      Name: `${e.firstName} ${e.lastName}`,
      Email: e.email,
      Phone: e.phone,
      Department: e.department?.name ?? '',
      Designation: e.designation,
      Status: e.status,
      BaseSalary: e.baseSalary,
    })),
    'employees-export',
  );
});

router.get('/:id', async (req, res) => {
  const emp = await prisma.employee.findUnique({
    where: { id: String(req.params.id) },
    include: {
      department: true,
      attendances: { take: 30, orderBy: { date: 'desc' } },
      leaveRequests: { take: 10, orderBy: { createdAt: 'desc' } },
      leaveBalances: true,
      payrolls: { take: 12, orderBy: [{ year: 'desc' }, { month: 'desc' }] },
      shifts: { take: 14, orderBy: { date: 'desc' } },
      performanceReviews: true,
      documents: true,
    },
  });
  if (!emp || emp.deletedAt) return fail(res, 'Employee not found', 404);
  return ok(res, emp);
});

router.post('/', requireRoles('ADMIN', 'HR'), validateBody(employeeSchema), async (req: AuthRequest, res) => {
  const employeeCode = await nextCode('EMP');
  const created = await prisma.employee.create({ data: { ...req.body, employeeCode } });
  await writeAudit(req, 'CREATE', 'Employee', created.id, null, created);
  return ok(res, created, 201);
});

router.patch('/:id', requireRoles('ADMIN', 'HR'), async (req: AuthRequest, res) => {
  const before = await prisma.employee.findUnique({ where: { id: String(req.params.id) } });
  if (!before) return fail(res, 'Employee not found', 404);
  const updated = await prisma.employee.update({ where: { id: String(req.params.id) }, data: req.body });
  await writeAudit(req, 'UPDATE', 'Employee', updated.id, before, updated);
  return ok(res, updated);
});

router.delete('/:id', requireRoles('ADMIN', 'HR'), async (req: AuthRequest, res) => {
  const before = await prisma.employee.findUnique({ where: { id: String(req.params.id) } });
  if (!before) return fail(res, 'Employee not found', 404);
  await prisma.employee.update({
    where: { id: String(req.params.id) },
    data: { deletedAt: new Date(), status: 'TERMINATED', deactivationReason: String(req.body?.reason ?? 'Deactivated') },
  });
  await writeAudit(req, 'DELETE', 'Employee', before.id, before, null);
  return ok(res, { deleted: true });
});

export default router;
