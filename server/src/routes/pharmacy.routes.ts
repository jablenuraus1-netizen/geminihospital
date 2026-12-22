import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';

const router = Router();
router.use(authenticate);

router.get('/medicines', async (_req, res) => {
  const meds = await prisma.medicine.findMany({
    where: { deletedAt: null },
    include: { batches: { orderBy: { expiryDate: 'asc' } } },
    orderBy: { name: 'asc' },
  });
  return ok(res, meds);
});

router.get('/movements', async (_req, res) => {
  const rows = await prisma.stockMovement.findMany({
    take: 100,
    orderBy: { createdAt: 'desc' },
    include: { medicine: { select: { name: true, code: true } } },
  });
  return ok(res, rows);
});

router.post('/batches', async (req: AuthRequest, res) => {
  const { medicineId, batchNumber, quantity, costPrice, expiryDate } = req.body;
  const batch = await prisma.medicineBatch.create({
    data: { medicineId, batchNumber, quantity: Number(quantity), costPrice: Number(costPrice), expiryDate: new Date(expiryDate) },
  });
  await prisma.stockMovement.create({
    data: { medicineId, type: 'IN', quantity: Number(quantity), reference: batchNumber, notes: 'Batch stock received' },
  });
  await writeAudit(req, 'CREATE', 'MedicineBatch', batch.id, null, batch);
  return ok(res, batch, 201);
});

export default router;
