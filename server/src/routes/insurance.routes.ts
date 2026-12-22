import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';

const router = Router();
router.use(authenticate);

router.get('/providers', async (_req, res) => ok(res, await prisma.insuranceProvider.findMany({ orderBy: { name: 'asc' } })));

router.get('/claims', async (_req, res) => {
  const claims = await prisma.insuranceClaim.findMany({
    orderBy: { submittedAt: 'desc' },
    include: { provider: true, invoice: { include: { patient: true } } },
  });
  return ok(res, claims);
});

router.post('/claims', async (req: AuthRequest, res) => {
  const claim = await prisma.insuranceClaim.create({
    data: {
      invoiceId: String(req.body.invoiceId),
      providerId: String(req.body.providerId),
      claimNumber: `CLM-${Date.now().toString().slice(-6)}`,
      claimedAmount: Number(req.body.claimedAmount),
      status: 'SUBMITTED',
    },
  });
  await writeAudit(req, 'CREATE', 'InsuranceClaim', claim.id, null, claim);
  return ok(res, claim, 201);
});

router.patch('/claims/:id/status', async (req: AuthRequest, res) => {
  const updated = await prisma.insuranceClaim.update({
    where: { id: String(req.params.id) },
    data: { status: String(req.body.status), approvedAmount: req.body.approvedAmount ? Number(req.body.approvedAmount) : undefined },
  });
  await writeAudit(req, 'UPDATE', 'InsuranceClaim', updated.id, null, updated);
  return ok(res, updated);
});

export default router;
