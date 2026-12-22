import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { nextCode } from '../utils/codeGenerator';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { emitEvent } from '../services/socket.service';

const router = Router();
router.use(authenticate);

router.get('/', async (_req, res) => {
  const rows = await prisma.payment.findMany({
    orderBy: { paidAt: 'desc' },
    include: {
      patient: { select: { firstName: true, lastName: true, patientCode: true } },
      invoice: { select: { invoiceCode: true, totalAmount: true } },
    },
  });
  return ok(res, rows);
});

router.post('/', async (req: AuthRequest, res) => {
  const { invoiceId, amount, method = 'CASH', reference } = req.body;
  const inv = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!inv) return fail(res, 'Invoice not found', 404);
  const amt = Number(amount);
  const paymentCode = await nextCode('PAY');

  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.create({
      data: { paymentCode, invoiceId, patientId: inv.patientId, amount: amt, method, reference, receivedBy: req.user?.email },
    });
    const newPaid = inv.paidAmount + amt;
    const status = newPaid >= inv.totalAmount ? 'PAID' : 'PARTIAL';
    const updatedInv = await tx.invoice.update({ where: { id: invoiceId }, data: { paidAmount: newPaid, status } });
    return { payment, invoice: updatedInv };
  });
  emitEvent('payment:received', result.payment);
  await writeAudit(req, 'CREATE', 'Payment', result.payment.id, null, result.payment);
  return ok(res, result, 201);
});

router.post('/:id/refund', async (req: AuthRequest, res) => {
  const { amount, reason } = req.body;
  const refund = await prisma.refund.create({
    data: { paymentId: String(req.params.id), amount: Number(amount), reason: String(reason ?? 'Refund requested') },
  });
  await writeAudit(req, 'CREATE', 'Refund', refund.id, null, refund);
  return ok(res, refund, 201);
});

export default router;
