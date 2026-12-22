import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';

const router = Router();
router.use(authenticate);

router.get('/', async (_req, res) => {
  const items = await prisma.radiologyOrder.findMany({
    orderBy: { createdAt: 'desc' },
    include: { patient: { select: { firstName: true, lastName: true, patientCode: true } } },
  });
  return ok(res, items);
});

router.post('/', async (req: AuthRequest, res) => {
  const created = await prisma.radiologyOrder.create({
    data: {
      patientId: String(req.body.patientId),
      modality: String(req.body.modality ?? 'XRAY'),
      studyName: String(req.body.studyName),
      price: Number(req.body.price ?? 85),
    },
  });
  await writeAudit(req, 'CREATE', 'RadiologyOrder', created.id, null, created);
  return ok(res, created, 201);
});

router.patch('/:id/report', async (req: AuthRequest, res) => {
  const updated = await prisma.radiologyOrder.update({
    where: { id: String(req.params.id) },
    data: { reportText: String(req.body.reportText), status: 'REPORTED', radiologist: req.user?.email },
  });
  await writeAudit(req, 'UPDATE', 'RadiologyOrder', updated.id, null, updated);
  return ok(res, updated);
});

export default router;
