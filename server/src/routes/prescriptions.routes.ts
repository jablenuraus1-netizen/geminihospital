import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { streamHospitalPdf } from '../services/pdf.service';
import { prescriptionSchema } from '../validators/phase1.validators';

const router = Router();
router.use(authenticate);

router.get('/medicines', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  const meds = await prisma.medicine.findMany({
    where: {
      deletedAt: null,
      ...(q ? { OR: [{ name: { contains: q } }, { genericName: { contains: q } }] } : {}),
    },
    take: 30,
    orderBy: { name: 'asc' },
  });
  return ok(res, meds);
});

router.get('/', async (_req, res) => {
  const items = await prisma.prescription.findMany({
    where: { deletedAt: null },
    take: 100,
    orderBy: { createdAt: 'desc' },
    include: {
      patient: { select: { firstName: true, lastName: true, patientCode: true } },
      doctor: { select: { firstName: true, lastName: true } },
      items: true,
    },
  });
  return ok(res, items);
});

router.post('/check-interactions', async (req, res) => {
  const names = (req.body.medicines ?? []) as string[];
  const meds = await prisma.medicine.findMany({ where: { name: { in: names } } });
  const warnings: string[] = [];
  for (let i = 0; i < meds.length; i++) {
    const interacts = (meds[i].interactions ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    for (let j = i + 1; j < meds.length; j++) {
      if (interacts.includes(meds[j].genericName.toLowerCase()) || interacts.includes(meds[j].name.toLowerCase())) {
        warnings.push(`Potential interaction between ${meds[i].name} and ${meds[j].name}`);
      }
    }
  }
  return ok(res, { warnings });
});

router.post('/', validateBody(prescriptionSchema), async (req: AuthRequest, res) => {
  const { patientId, doctorId, medicalRecordId, notes, items } = req.body;
  const created = await prisma.prescription.create({
    data: {
      patientId, doctorId, medicalRecordId: medicalRecordId || null, notes, status: 'ACTIVE',
      items: { create: items },
    },
    include: { items: true },
  });
  await writeAudit(req, 'CREATE', 'Prescription', created.id, null, created);
  return ok(res, created, 201);
});

router.patch('/:id/dispense', async (req: AuthRequest, res) => {
  const existing = await prisma.prescription.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) return fail(res, 'Prescription not found', 404);
  if (existing.status === 'DISPENSED') return fail(res, 'Already dispensed', 409);
  const updated = await prisma.prescription.update({
    where: { id: String(req.params.id) },
    data: { status: 'DISPENSED', dispensedAt: new Date(), dispensedBy: req.user!.userId },
  });
  await writeAudit(req, 'UPDATE', 'Prescription', updated.id, existing, updated);
  return ok(res, updated);
});

router.get('/:id/pdf', async (req, res) => {
  const rx = await prisma.prescription.findUnique({
    where: { id: String(req.params.id) },
    include: { patient: true, doctor: true, items: true },
  });
  if (!rx) return fail(res, 'Prescription not found', 404);
  streamHospitalPdf(res, `rx-${rx.patient.patientCode}`, 'Medical Prescription (Rx)', (doc) => {
    doc.text(`Patient: ${rx.patient.firstName} ${rx.patient.lastName} (${rx.patient.patientCode})`);
    doc.text(`Prescribing Physician: Dr. ${rx.doctor.firstName} ${rx.doctor.lastName}`);
    doc.text(`Status: ${rx.status}`);
    doc.moveDown();
    rx.items.forEach((item, idx) => {
      doc.text(`${idx + 1}. ${item.medicineName} — ${item.dosage} | ${item.frequency} | ${item.duration} | Qty: ${item.quantity} (${item.route})`);
    });
    if (rx.notes) {
      doc.moveDown().text(`Notes: ${rx.notes}`);
    }
  });
});

export default router;
