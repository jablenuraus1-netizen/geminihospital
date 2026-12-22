import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';

const router = Router();
router.use(authenticate);

// 31. ICU / Critical Care
router.get('/icu', async (_req, res) => ok(res, {
  records: await prisma.iCURecord.findMany({ orderBy: { recordedAt: 'desc' }, take: 30 }),
  ventilators: await prisma.ventilatorLog.findMany({ orderBy: { recordedAt: 'desc' }, take: 30 }),
}));
router.post('/icu', async (req: AuthRequest, res) => {
  const rec = await prisma.iCURecord.create({ data: { patientId: String(req.body.patientId), sofaScore: Number(req.body.sofaScore ?? 0), news2Score: Number(req.body.news2Score ?? 0), notes: req.body.notes } });
  await writeAudit(req, 'CREATE', 'ICURecord', rec.id, null, rec);
  return ok(res, rec, 201);
});

// 32. Nursing Station
router.get('/nursing', async (_req, res) => ok(res, {
  carePlans: await prisma.nursingCarePlan.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
  mar: await prisma.mARRecord.findMany({ orderBy: { administeredAt: 'desc' }, take: 30 }),
}));

// 33. Blood Bank
router.get('/blood-bank', async (_req, res) => ok(res, {
  donors: await prisma.bloodDonor.findMany({ take: 30 }),
  units: await prisma.bloodUnit.findMany({ orderBy: { expiryDate: 'asc' }, take: 50 }),
  crossmatches: await prisma.crossmatch.findMany({ orderBy: { testedAt: 'desc' }, take: 20 }),
}));

// 34. Dialysis
router.get('/dialysis', async (_req, res) => ok(res, await prisma.dialysisSession.findMany({ orderBy: { sessionDate: 'desc' }, take: 30 })));

// 35. Oncology
router.get('/oncology', async (_req, res) => ok(res, await prisma.chemoProtocol.findMany({ orderBy: { createdAt: 'desc' }, take: 30 })));

// 36. Maternity
router.get('/maternity', async (_req, res) => ok(res, {
  pregnancies: await prisma.pregnancyRecord.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
  visits: await prisma.antenatalVisit.findMany({ orderBy: { visitDate: 'desc' }, take: 30 }),
}));

// 37. Dental
router.get('/dental', async (_req, res) => ok(res, await prisma.toothChart.findMany({ orderBy: { updatedAt: 'desc' }, take: 50 })));

// 38. Ophthalmology
router.get('/ophthalmology', async (_req, res) => ok(res, await prisma.eyeRecord.findMany({ orderBy: { recordedAt: 'desc' }, take: 30 })));

// 39. Physiotherapy
router.get('/physio', async (_req, res) => ok(res, await prisma.physioSession.findMany({ orderBy: { sessionAt: 'desc' }, take: 30 })));

// 40. Dietary / Nutrition
router.get('/dietary', async (_req, res) => ok(res, await prisma.dietOrder.findMany({ orderBy: { createdAt: 'desc' }, take: 30 })));

// 41. Endoscopy
router.get('/endoscopy', async (_req, res) => ok(res, await prisma.endoscopyProcedure.findMany({ orderBy: { performedAt: 'desc' }, take: 30 })));

// 42. Cardiology Diagnostics
router.get('/cardiology', async (_req, res) => ok(res, await prisma.cardiologyStudy.findMany({ orderBy: { performedAt: 'desc' }, take: 30 })));

export default router;
