import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { sendSpreadsheet } from '../services/export.service';
import { attendanceSchema } from '../validators/phase1.validators';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res) => {
  const dateParam = req.query.date ? new Date(String(req.query.date)) : new Date();
  dateParam.setHours(0, 0, 0, 0);
  const nextDay = new Date(dateParam.getTime() + 86400000);
  const items = await prisma.attendance.findMany({
    where: { date: { gte: dateParam, lt: nextDay } },
    include: { employee: { select: { firstName: true, lastName: true, employeeCode: true, designation: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return ok(res, items);
});

router.get('/export/csv', async (_req, res) => {
  const rows = await prisma.attendance.findMany({
    take: 500,
    orderBy: { date: 'desc' },
    include: { employee: { select: { employeeCode: true, firstName: true, lastName: true } } },
  });
  sendSpreadsheet(
    res,
    rows.map((r) => ({
      Code: r.employee.employeeCode,
      Employee: `${r.employee.firstName} ${r.employee.lastName}`,
      Date: r.date.toISOString().slice(0, 10),
      Status: r.status,
      OvertimeHrs: r.overtime,
    })),
    'attendance-export',
  );
});

router.post('/', validateBody(attendanceSchema), async (req: AuthRequest, res) => {
  const dt = new Date(req.body.date);
  dt.setHours(0, 0, 0, 0);
  const record = await prisma.attendance.upsert({
    where: { employeeId_date: { employeeId: req.body.employeeId, date: dt } },
    update: { status: req.body.status, overtime: req.body.overtime, notes: req.body.notes },
    create: {
      employeeId: req.body.employeeId,
      date: dt,
      status: req.body.status,
      overtime: req.body.overtime,
      notes: req.body.notes,
      checkIn: req.body.status === 'PRESENT' || req.body.status === 'LATE' ? new Date() : null,
    },
  });
  await writeAudit(req, 'UPDATE', 'Attendance', record.id, null, record);
  return ok(res, record, 201);
});

export default router;
