import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';

const router = Router();
router.use(authenticate);

router.get('/', async (_req, res) => ok(res, await prisma.ambulance.findMany({ orderBy: { plateNumber: 'asc' } })));

router.post('/', async (req: AuthRequest, res) => {
  const created = await prisma.ambulance.create({
    data: {
      plateNumber: String(req.body.plateNumber),
      vehicleType: String(req.body.vehicleType ?? 'ALS'),
      driverName: req.body.driverName,
      status: 'AVAILABLE',
    },
  });
  await writeAudit(req, 'CREATE', 'Ambulance', created.id, null, created);
  return ok(res, created, 201);
});

router.patch('/:id/status', async (req: AuthRequest, res) => {
  const updated = await prisma.ambulance.update({ where: { id: String(req.params.id) }, data: { status: String(req.body.status) } });
  await writeAudit(req, 'UPDATE', 'Ambulance', updated.id, null, updated);
  return ok(res, updated);
});

export default router;
