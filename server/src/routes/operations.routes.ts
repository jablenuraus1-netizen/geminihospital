import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { streamHospitalPdf } from '../services/pdf.service';

const router = Router();
router.use(authenticate);

// 43. CPOE (structured order sets summary)
router.get('/cpoe', async (_req, res) => ok(res, {
  labs: await prisma.labOrder.findMany({ take: 15, orderBy: { orderedAt: 'desc' }, include: { patient: { select: { firstName: true, lastName: true, patientCode: true } } } }),
  prescriptions: await prisma.prescription.findMany({ take: 15, orderBy: { createdAt: 'desc' }, include: { patient: { select: { firstName: true, lastName: true } }, items: true } }),
}));

// 44. CDSS (drug interaction rules)
router.get('/cdss', async (_req, res) => {
  const meds = await prisma.medicine.findMany({ where: { interactions: { not: null } }, take: 25, select: { code: true, name: true, genericName: true, interactions: true } });
  return ok(res, meds);
});

// 45. RIS/PACS
router.get('/ris-pacs', async (_req, res) => ok(res, await prisma.radiologyOrder.findMany({ take: 30, orderBy: { createdAt: 'desc' }, include: { patient: { select: { firstName: true, lastName: true, patientCode: true } } } })));

// 46. LIS & Analyzer QC
router.get('/lis-qc', async (_req, res) => ok(res, await prisma.qCSample.findMany({ orderBy: { testedAt: 'desc' }, take: 30 })));

// 47. CSSD (+ Cycle PDF)
router.get('/cssd', async (_req, res) => ok(res, {
  cycles: await prisma.cSSDCycle.findMany({ orderBy: { ranAt: 'desc' }, take: 30 }),
  instruments: await prisma.instrumentSet.findMany({ orderBy: { code: 'asc' }, take: 30 }),
}));
router.get('/cssd/:id/pdf', async (req, res) => {
  const c = await prisma.cSSDCycle.findUnique({ where: { id: String(req.params.id) } });
  if (!c) return fail(res, 'CSSD cycle not found', 404);
  streamHospitalPdf(res, `cssd-${c.cycleNumber}`, `CSSD Sterilization Cycle Report (${c.cycleNumber})`, (doc) => {
    doc.text(`Sterilizer: ${c.sterilizer}`);
    doc.text(`Biological / Chemical Indicator: ${c.indicatorOk ? 'PASS' : 'FAIL'}`);
    doc.text(`Cycle Date: ${c.ranAt.toISOString()}`);
  });
});

// 48. Infection Control (IPC)
router.get('/ipc', async (_req, res) => ok(res, await prisma.infectionSurveillance.findMany({ orderBy: { notifiedAt: 'desc' }, take: 30 })));

// 49. Biomedical Equipment
router.get('/biomedical', async (_req, res) => ok(res, await prisma.biomedicalAsset.findMany({ orderBy: { assetCode: 'asc' }, take: 30 })));

// 50. Medical Coding / DRG
router.get('/coding', async (_req, res) => ok(res, await prisma.dRGCode.findMany({ orderBy: { code: 'asc' }, take: 40 })));

// 51. Mortuary (+ Death Certificate PDF)
router.get('/mortuary', async (_req, res) => ok(res, await prisma.mortuary.findMany({ orderBy: { dateOfDeath: 'desc' }, take: 30 })));
router.get('/mortuary/:id/death-cert', async (req, res) => {
  const m = await prisma.mortuary.findUnique({ where: { id: String(req.params.id) } });
  if (!m) return fail(res, 'Mortuary record not found', 404);
  streamHospitalPdf(res, `death-cert-${m.compartment}`, 'Medical Certificate of Death', (doc) => {
    doc.text(`Deceased Name: ${m.deceasedName}`);
    doc.text(`Compartment: ${m.compartment}`);
    doc.text(`Date of Death: ${m.dateOfDeath.toISOString().slice(0, 10)}`);
    doc.text(`Cause of Death: ${m.causeOfDeath ?? 'Pending Coroner Review'}`);
    doc.text(`Status: ${m.status}`);
  });
});

// 52. Housekeeping
router.get('/housekeeping', async (_req, res) => ok(res, await prisma.housekeepingTask.findMany({ orderBy: { createdAt: 'desc' }, take: 30 })));

// 53. Laundry & Linen
router.get('/linen', async (_req, res) => ok(res, await prisma.linenInventory.findMany({ orderBy: { itemName: 'asc' }, take: 30 })));

// 54. Security & Visitors
router.get('/visitors', async (_req, res) => ok(res, await prisma.visitorLog.findMany({ orderBy: { checkIn: 'desc' }, take: 30 })));
router.post('/visitors', async (req: AuthRequest, res) => {
  const v = await prisma.visitorLog.create({
    data: { visitorName: String(req.body.visitorName), badgeNumber: `BDG-${Date.now().toString().slice(-4)}`, visiting: String(req.body.visiting) },
  });
  await writeAudit(req, 'CREATE', 'VisitorLog', v.id, null, v);
  return ok(res, v, 201);
});

// 55. Facility & Infrastructure
router.get('/facility', async (_req, res) => ok(res, await prisma.facilityWorkOrder.findMany({ orderBy: { createdAt: 'desc' }, take: 30 })));

// 56. Transport & Fleet
router.get('/transport', async (_req, res) => ok(res, await prisma.vehicle.findMany({ orderBy: { plateNumber: 'asc' }, take: 30 })));

// 57. Cafeteria
router.get('/cafeteria', async (_req, res) => ok(res, await prisma.cafeteriaMenu.findMany({ orderBy: { category: 'asc' }, take: 30 })));

// 58. Parking
router.get('/parking', async (_req, res) => ok(res, await prisma.parkingSlot.findMany({ orderBy: { slotCode: 'asc' }, take: 40 })));

export default router;
