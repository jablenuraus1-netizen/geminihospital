import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';

const router = Router();
router.use(authenticate);

router.get('/theaters', async (_req, res) => ok(res, await prisma.operatingTheater.findMany({ orderBy: { name: 'asc' } })));

router.get('/', async (_req, res) => {
  const items = await prisma.surgery.findMany({
    orderBy: { scheduledAt: 'desc' },
    include: {
      patient: { select: { firstName: true, lastName: true, patientCode: true } },
      theater: { select: { name: true, specialty: true } },
    },
  });
  return ok(res, items);
});

router.post('/', async (req: AuthRequest, res) => {
  const created = await prisma.surgery.create({
    data: {
      patientId: String(req.body.patientId),
      theaterId: String(req.body.theaterId),
      procedureName: String(req.body.procedureName),
      scheduledAt: new Date(req.body.scheduledAt),
      durationMin: Number(req.body.durationMin ?? 90),
    },
  });
  await writeAudit(req, 'CREATE', 'Surgery', created.id, null, created);
  return ok(res, created, 201);
});

router.patch('/:id/status', async (req: AuthRequest, res) => {
  const updated = await prisma.surgery.update({ where: { id: String(req.params.id) }, data: { status: String(req.body.status) } });
  await writeAudit(req, 'UPDATE', 'Surgery', updated.id, null, updated);
  return ok(res, updated);
});

export default router;
