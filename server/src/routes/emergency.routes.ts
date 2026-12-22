import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { emitEvent } from '../services/socket.service';

const router = Router();
router.use(authenticate);

router.get('/', async (_req, res) => {
  const items = await prisma.emergencyCase.findMany({ orderBy: { arrivedAt: 'desc' }, take: 100 });
  return ok(res, items);
});

router.post('/', async (req: AuthRequest, res) => {
  const created = await prisma.emergencyCase.create({
    data: {
      patientName: String(req.body.patientName),
      triageLevel: String(req.body.triageLevel ?? 'YELLOW'),
      chiefComplaint: String(req.body.chiefComplaint),
      status: 'WAITING',
    },
  });
  emitEvent('emergency:updated', created);
  await writeAudit(req, 'CREATE', 'EmergencyCase', created.id, null, created);
  return ok(res, created, 201);
});

router.patch('/:id/status', async (req: AuthRequest, res) => {
  const updated = await prisma.emergencyCase.update({
    where: { id: String(req.params.id) },
    data: { status: String(req.body.status), disposition: req.body.disposition },
  });
  emitEvent('emergency:updated', updated);
  await writeAudit(req, 'UPDATE', 'EmergencyCase', updated.id, null, updated);
  return ok(res, updated);
});

export default router;
