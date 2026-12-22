import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { nextCode } from '../utils/codeGenerator';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { streamHospitalPdf } from '../services/pdf.service';
import { sendSpreadsheet } from '../services/export.service';
import { patientSchema } from '../validators/phase1.validators';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res) => {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 10)));
  const search = String(req.query.search ?? '').trim();
  const where = {
    deletedAt: null,
    ...(search
      ? {
          OR: [
            { firstName: { contains: search } },
            { lastName: { contains: search } },
            { phone: { contains: search } },
            { patientCode: { contains: search } },
          ],
        }
      : {}),
  };
  const [items, total] = await Promise.all([
    prisma.patient.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' } }),
    prisma.patient.count({ where }),
  ]);
  return ok(res, { items, total, page, limit, totalPages: Math.ceil(total / limit) });
});

router.get('/export/csv', async (_req, res) => {
  const rows = await prisma.patient.findMany({ where: { deletedAt: null } });
  sendSpreadsheet(
    res,
    rows.map((p) => ({
      Code: p.patientCode,
      Name: `${p.firstName} ${p.lastName}`,
      Phone: p.phone,
      Gender: p.gender,
      BloodGroup: p.bloodGroup ?? '',
      City: p.city ?? '',
    })),
    'patients-export',
  );
});

router.get('/:id', async (req: AuthRequest, res) => {
  const patient = await prisma.patient.findUnique({
    where: { id: String(req.params.id) },
    include: {
      allergies: true,
      vitals: { take: 10, orderBy: { recordedAt: 'desc' } },
      appointments: { take: 10, orderBy: { scheduledAt: 'desc' }, include: { doctor: { select: { firstName: true, lastName: true } } } },
      medicalRecords: { take: 10, orderBy: { visitDate: 'desc' }, include: { doctor: { select: { firstName: true, lastName: true } } } },
      prescriptions: { take: 10, orderBy: { createdAt: 'desc' }, include: { items: true } },
      invoices: { take: 10, orderBy: { createdAt: 'desc' } },
      insurances: { include: { provider: true } },
    },
  });
  if (!patient || patient.deletedAt) return fail(res, 'Patient not found', 404);
  await writeAudit(req, 'VIEW_PHI', 'Patient', patient.id);
  return ok(res, patient);
});

router.post('/', validateBody(patientSchema), async (req: AuthRequest, res) => {
  const patientCode = await nextCode('PAT');
  const created = await prisma.patient.create({
    data: {
      ...req.body,
      email: req.body.email || null,
      dateOfBirth: new Date(req.body.dateOfBirth),
      patientCode,
    },
  });
  await writeAudit(req, 'CREATE', 'Patient', created.id, null, created);
  return ok(res, created, 201);
});

router.patch('/:id', async (req: AuthRequest, res) => {
  const before = await prisma.patient.findUnique({ where: { id: String(req.params.id) } });
  if (!before) return fail(res, 'Patient not found', 404);
  const updated = await prisma.patient.update({ where: { id: String(req.params.id) }, data: req.body });
  await writeAudit(req, 'UPDATE', 'Patient', updated.id, before, updated);
  return ok(res, updated);
});

router.get('/:id/id-card', async (req, res) => {
  const p = await prisma.patient.findUnique({ where: { id: String(req.params.id) } });
  if (!p) return fail(res, 'Patient not found', 404);
  streamHospitalPdf(res, `patient-card-${p.patientCode}`, 'Patient Identification Card', (doc) => {
    doc.rect(48, 130, 320, 175).strokeColor('#059669').lineWidth(2).stroke();
    doc.fontSize(13).font('Helvetica-Bold').fillColor('#065F46').text(`${p.firstName} ${p.lastName}`, 64, 150);
    doc.fontSize(10).font('Helvetica').fillColor('#334155');
    doc.text(`Patient ID: ${p.patientCode}`, 64, 178);
    doc.text(`Gender: ${p.gender} | Blood Group: ${p.bloodGroup ?? 'N/A'}`, 64, 196);
    doc.text(`DOB: ${p.dateOfBirth.toISOString().slice(0, 10)}`, 64, 214);
    doc.text(`Phone: ${p.phone}`, 64, 232);
    doc.text(`Emergency: ${p.emergencyName ?? 'N/A'} (${p.emergencyPhone ?? 'N/A'})`, 64, 250);
  });
});

router.delete('/:id', async (req: AuthRequest, res) => {
  await prisma.patient.update({ where: { id: String(req.params.id) }, data: { deletedAt: new Date(), isActive: false } });
  await writeAudit(req, 'DELETE', 'Patient', String(req.params.id));
  return ok(res, { deleted: true });
});

export default router;
