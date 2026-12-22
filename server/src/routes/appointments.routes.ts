import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { emitEvent } from '../services/socket.service';
import { appointmentSchema, appointmentStatusSchema } from '../validators/phase1.validators';

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  SCHEDULED: ['CONFIRMED', 'CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

const router = Router();
router.use(authenticate);

router.get('/', async (req, res) => {
  const status = String(req.query.status ?? '').trim();
  const items = await prisma.appointment.findMany({
    where: { deletedAt: null, ...(status ? { status } : {}) },
    take: 200,
    orderBy: { scheduledAt: 'desc' },
    include: {
      patient: { select: { id: true, firstName: true, lastName: true, patientCode: true, phone: true } },
      doctor: { select: { id: true, firstName: true, lastName: true, designation: true, specialization: true } },
    },
  });
  return ok(res, items);
});

router.post('/', validateBody(appointmentSchema), async (req: AuthRequest, res) => {
  const scheduledAt = new Date(req.body.scheduledAt);
  const dayStart = new Date(scheduledAt); dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(scheduledAt); dayEnd.setHours(23, 59, 59, 999);
  const queueCount = await prisma.appointment.count({
    where: { doctorId: req.body.doctorId, scheduledAt: { gte: dayStart, lte: dayEnd } },
  });
  const created = await prisma.appointment.create({
    data: { ...req.body, scheduledAt, queueNumber: queueCount + 1, status: 'SCHEDULED' },
    include: {
      patient: { select: { firstName: true, lastName: true, patientCode: true } },
      doctor: { select: { firstName: true, lastName: true } },
    },
  });
  emitEvent('appointment:updated', created);
  await writeAudit(req, 'CREATE', 'Appointment', created.id, null, created);
  return ok(res, created, 201);
});

router.patch('/:id/status', validateBody(appointmentStatusSchema), async (req: AuthRequest, res) => {
  const current = await prisma.appointment.findUnique({ where: { id: String(req.params.id) } });
  if (!current) return fail(res, 'Appointment not found', 404);
  const nextStatus = req.body.status as string;
  if (nextStatus !== current.status && !(ALLOWED_TRANSITIONS[current.status] ?? []).includes(nextStatus)) {
    return fail(res, `Invalid transition from ${current.status} to ${nextStatus}`, 409);
  }
  const updated = await prisma.appointment.update({
    where: { id: String(req.params.id) },
    data: { status: nextStatus, cancelReason: req.body.cancelReason },
  });
  emitEvent('appointment:updated', updated);
  await writeAudit(req, 'UPDATE', 'Appointment', updated.id, current, updated);
  return ok(res, updated);
});

export default router;
