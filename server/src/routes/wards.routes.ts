import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { emitEvent } from '../services/socket.service';

const router = Router();
router.use(authenticate);

router.get('/', async (_req, res) => {
  const wards = await prisma.ward.findMany({
    include: { beds: { orderBy: { bedNumber: 'asc' } } },
    orderBy: { name: 'asc' },
  });
  return ok(res, wards);
});

router.post('/', async (req: AuthRequest, res) => {
  const { name, wardType, floor, capacity, dailyRate } = req.body;
  const ward = await prisma.ward.create({
    data: { name, wardType: wardType ?? 'GENERAL', floor: floor ?? '1st', capacity: Number(capacity ?? 10), dailyRate: Number(dailyRate ?? 150) },
  });
  await writeAudit(req, 'CREATE', 'Ward', ward.id, null, ward);
  return ok(res, ward, 201);
});

router.patch('/beds/:id/status', async (req: AuthRequest, res) => {
  const status = String(req.body.status ?? '');
  if (!['AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE', 'RESERVED'].includes(status)) {
    return fail(res, 'Invalid bed status', 400);
  }
  const bed = await prisma.bed.update({ where: { id: String(req.params.id) }, data: { status } });
  emitEvent('bed:updated', bed);
  await writeAudit(req, 'UPDATE', 'Bed', bed.id, null, bed);
  return ok(res, bed);
});

export default router;
