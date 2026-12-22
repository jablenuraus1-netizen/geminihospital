import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';

const router = Router();
router.use(authenticate);

router.get('/low-stock', async (_req, res) => {
  const meds = await prisma.medicine.findMany({ include: { batches: true } });
  const flagged = meds
    .map((m) => ({
      id: m.id,
      code: m.code,
      name: m.name,
      reorderLevel: m.reorderLevel,
      totalQty: m.batches.reduce((sum, b) => sum + b.quantity, 0),
    }))
    .filter((m) => m.totalQty <= m.reorderLevel);
  return ok(res, flagged);
});

router.post('/adjust', async (req: AuthRequest, res) => {
  const { medicineId, quantity, notes } = req.body;
  const mv = await prisma.stockMovement.create({
    data: { medicineId, type: 'ADJUSTMENT', quantity: Number(quantity), notes: String(notes ?? 'Manual adjustment') },
  });
  await writeAudit(req, 'CREATE', 'StockMovement', mv.id, null, mv);
  return ok(res, mv, 201);
});

export default router;
