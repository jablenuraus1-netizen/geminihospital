import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { nextCode } from '../utils/codeGenerator';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { emitEvent } from '../services/socket.service';
import { streamHospitalPdf } from '../services/pdf.service';

const router = Router();
router.use(authenticate);

router.get('/tests', async (_req, res) => ok(res, await prisma.labTest.findMany({ orderBy: { name: 'asc' } })));

router.get('/orders', async (_req, res) => {
  const items = await prisma.labOrder.findMany({
    orderBy: { orderedAt: 'desc' },
    include: {
      patient: { select: { firstName: true, lastName: true, patientCode: true } },
      items: { include: { labTest: true } },
    },
  });
  return ok(res, items);
});

router.post('/orders', async (req: AuthRequest, res) => {
  const orderCode = await nextCode('LAB');
  const testIds = (req.body.testIds ?? []) as string[];
  const created = await prisma.labOrder.create({
    data: {
      orderCode,
      patientId: String(req.body.patientId),
      priority: String(req.body.priority ?? 'ROUTINE'),
      status: 'ORDERED',
      items: { create: testIds.map((labTestId) => ({ labTestId })) },
    },
    include: { items: { include: { labTest: true } } },
  });
  await writeAudit(req, 'CREATE', 'LabOrder', created.id, null, created);
  return ok(res, created, 201);
});

router.patch('/orders/:id/result', async (req: AuthRequest, res) => {
  const { itemId, result, isAbnormal } = req.body;
  await prisma.labOrderItem.update({
    where: { id: itemId },
    data: { result: String(result), isAbnormal: Boolean(isAbnormal) },
  });
  const order = await prisma.labOrder.update({
    where: { id: String(req.params.id) },
    data: { status: 'COMPLETED', verifiedAt: new Date() },
  });
  emitEvent('lab:result_ready', order);
  await writeAudit(req, 'UPDATE', 'LabOrder', order.id, null, order);
  return ok(res, order);
});

router.get('/orders/:id/pdf', async (req, res) => {
  const o = await prisma.labOrder.findUnique({
    where: { id: String(req.params.id) },
    include: { patient: true, items: { include: { labTest: true } } },
  });
  if (!o) return fail(res, 'Lab order not found', 404);
  streamHospitalPdf(res, `lab-${o.orderCode}`, `Laboratory Report (${o.orderCode})`, (doc) => {
    doc.text(`Patient: ${o.patient.firstName} ${o.patient.lastName} (${o.patient.patientCode})`);
    doc.text(`Priority: ${o.priority} | Status: ${o.status}`);
    doc.moveDown();
    o.items.forEach((it) => {
      doc.text(`${it.labTest.name}: ${it.result ?? 'Pending'} ${it.labTest.unit ?? ''} (Ref: ${it.labTest.normalRange ?? 'N/A'}) ${it.isAbnormal ? '[ABNORMAL]' : ''}`);
    });
  });
});

export default router;
