import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';

const router = Router();
router.use(authenticate);

router.get('/', async (_req, res) => ok(res, await prisma.supplier.findMany({ orderBy: { name: 'asc' } })));

router.post('/', async (req: AuthRequest, res) => {
  const s = await prisma.supplier.create({ data: req.body });
  await writeAudit(req, 'CREATE', 'Supplier', s.id, null, s);
  return ok(res, s, 201);
});

router.get('/pos', async (_req, res) => {
  const pos = await prisma.purchaseOrder.findMany({
    orderBy: { orderedAt: 'desc' },
    include: { supplier: true, items: { include: { medicine: true } } },
  });
  return ok(res, pos);
});

router.patch('/pos/:id/receive', async (req: AuthRequest, res) => {
  const updated = await prisma.purchaseOrder.update({
    where: { id: String(req.params.id) },
    data: { status: 'RECEIVED', receivedAt: new Date() },
  });
  await writeAudit(req, 'UPDATE', 'PurchaseOrder', updated.id, null, updated);
  return ok(res, updated);
});

export default router;
