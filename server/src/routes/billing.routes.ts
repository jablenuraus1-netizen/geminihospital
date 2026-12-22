import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { nextCode } from '../utils/codeGenerator';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { streamHospitalPdf } from '../services/pdf.service';
import { sendSpreadsheet } from '../services/export.service';

const router = Router();
router.use(authenticate);

router.get('/invoices', async (_req, res) => {
  const items = await prisma.invoice.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      patient: { select: { firstName: true, lastName: true, patientCode: true } },
      items: true,
      payments: true,
    },
  });
  return ok(res, items);
});

router.post('/invoices', async (req: AuthRequest, res) => {
  const { patientId, items, discount = 0 } = req.body as {
    patientId: string;
    discount?: number;
    items: { description: string; category: string; quantity: number; unitPrice: number }[];
  };
  const subtotal = items.reduce((s, it) => s + Number(it.quantity) * Number(it.unitPrice), 0);
  const taxAmount = Math.round(subtotal * 0.05 * 100) / 100;
  const totalAmount = Math.max(0, subtotal + taxAmount - Number(discount));
  const invoiceCode = await nextCode('INV');

  const inv = await prisma.invoice.create({
    data: {
      invoiceCode,
      patientId,
      subtotal,
      taxAmount,
      discount: Number(discount),
      totalAmount,
      status: 'UNPAID',
      items: {
        create: items.map((it) => ({
          description: it.description,
          category: it.category,
          quantity: Number(it.quantity),
          unitPrice: Number(it.unitPrice),
          totalPrice: Number(it.quantity) * Number(it.unitPrice),
        })),
      },
    },
    include: { items: true },
  });
  await writeAudit(req, 'CREATE', 'Invoice', inv.id, null, inv);
  return ok(res, inv, 201);
});

router.get('/invoices/:id/pdf', async (req, res) => {
  const inv = await prisma.invoice.findUnique({ where: { id: String(req.params.id) }, include: { patient: true, items: true } });
  if (!inv) return fail(res, 'Invoice not found', 404);
  streamHospitalPdf(res, `invoice-${inv.invoiceCode}`, `Tax Invoice (${inv.invoiceCode})`, (doc) => {
    doc.text(`Patient: ${inv.patient.firstName} ${inv.patient.lastName} (${inv.patient.patientCode})`);
    doc.text(`Status: ${inv.status}`);
    doc.moveDown();
    inv.items.forEach((it) => doc.text(`${it.description} (${it.category}) — ${it.quantity} x $${it.unitPrice.toFixed(2)} = $${it.totalPrice.toFixed(2)}`));
    doc.moveDown();
    doc.text(`Subtotal: $${inv.subtotal.toFixed(2)}`);
    doc.text(`Tax (5%): $${inv.taxAmount.toFixed(2)}`);
    doc.text(`Discount: -$${inv.discount.toFixed(2)}`);
    doc.font('Helvetica-Bold').fontSize(12).text(`Total: $${inv.totalAmount.toFixed(2)} | Paid: $${inv.paidAmount.toFixed(2)}`);
  });
});

router.get('/export/csv', async (_req, res) => {
  const rows = await prisma.invoice.findMany({ include: { patient: true } });
  sendSpreadsheet(
    res,
    rows.map((i) => ({
      Code: i.invoiceCode,
      Patient: `${i.patient.firstName} ${i.patient.lastName}`,
      Total: i.totalAmount,
      Paid: i.paidAmount,
      Status: i.status,
    })),
    'invoices-export',
  );
});

export default router;
