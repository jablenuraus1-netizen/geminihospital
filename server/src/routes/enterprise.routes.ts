import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { authenticate } from '../middleware/auth.middleware';
import { streamHospitalPdf } from '../services/pdf.service';

const router = Router();
router.use(authenticate);

// 59. RCM
router.get('/rcm', async (_req, res) => {
  const [invoices, claims] = await Promise.all([
    prisma.invoice.groupBy({ by: ['status'], _count: true, _sum: { totalAmount: true, paidAmount: true } }),
    prisma.insuranceClaim.groupBy({ by: ['status'], _count: true, _sum: { claimedAmount: true } }),
  ]);
  return ok(res, { invoices, claims });
});

// 60. AR / AP
router.get('/ar-ap', async (_req, res) => ok(res, {
  receivables: await prisma.invoice.findMany({ where: { status: { in: ['UNPAID', 'PARTIAL', 'OVERDUE'] } }, take: 30, include: { patient: { select: { firstName: true, lastName: true, patientCode: true } } } }),
  payables: await prisma.purchaseOrder.findMany({ take: 30, include: { supplier: { select: { name: true } } } }),
}));

// 61. Cost Accounting & Budgeting
router.get('/cost-accounting', async (_req, res) => ok(res, await prisma.budget.findMany({ include: { department: { select: { name: true, code: true } } } })));

// 62. Fixed Assets
router.get('/fixed-assets', async (_req, res) => ok(res, await prisma.fixedAsset.findMany({ orderBy: { assetTag: 'asc' } })));

// 63. e-Invoicing & Tax Compliance
router.get('/tax-compliance', async (_req, res) => ok(res, await prisma.taxFiling.findMany({ orderBy: { createdAt: 'desc' } })));

// 64. Payer / TPA Contracts
router.get('/payer-contracts', async (_req, res) => ok(res, await prisma.payerContract.findMany({ include: { provider: { select: { name: true } } } })));

// 65. Quality / Accreditation / CAPA (+ PDF report)
router.get('/quality', async (_req, res) => ok(res, {
  indicators: await prisma.qualityIndicator.findMany(),
  audits: await prisma.qualityAudit.findMany({ orderBy: { auditedAt: 'desc' } }),
  capas: await prisma.cAPA.findMany({ orderBy: { createdAt: 'desc' } }),
  incidents: await prisma.incident.findMany({ orderBy: { occurredAt: 'desc' }, take: 20 }),
}));
router.get('/quality/:id/pdf', async (req, res) => {
  const a = await prisma.qualityAudit.findUnique({ where: { id: String(req.params.id) } });
  if (!a) return fail(res, 'Quality audit not found', 404);
  streamHospitalPdf(res, `quality-audit-${a.standard}`, `Quality Accreditation Audit (${a.standard})`, (doc) => {
    doc.text(`Area: ${a.area}`);
    doc.text(`Compliance Score: ${a.score}%`);
    doc.text(`Findings: ${a.findings ?? 'No critical non-conformities.'}`);
    doc.text(`Audit Date: ${a.auditedAt.toISOString().slice(0, 10)}`);
  });
});

// 66. Consent Management
router.get('/consents', async (_req, res) => ok(res, await prisma.consent.findMany({ take: 30, orderBy: { signedAt: 'desc' } })));

// 67. Grievances & Feedback
router.get('/grievances', async (_req, res) => ok(res, {
  grievances: await prisma.grievance.findMany({ orderBy: { createdAt: 'desc' } }),
  feedback: await prisma.feedback.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
}));

// 68. Clinical Audit & Research
router.get('/clinical-audit', async (_req, res) => ok(res, await prisma.clinicalAudit.findMany({ orderBy: { auditedAt: 'desc' } })));

// 69. Statutory & Regulatory Reporting
router.get('/statutory', async (_req, res) => ok(res, [
  { report: 'Birth & Death Registration Return', period: 'Monthly', status: 'READY' },
  { report: 'Notifiable Disease Surveillance (MOH)', period: 'Weekly', status: 'FILED' },
  { report: 'Tax / VAT Statutory Return', period: 'Quarterly', status: 'PENDING' },
]));

// 70. Interop (HL7 / FHIR)
router.get('/interop', async (_req, res) => ok(res, {
  endpoints: await prisma.integrationEndpoint.findMany(),
  hl7Messages: await prisma.hL7Message.findMany({ take: 20, orderBy: { createdAt: 'desc' } }),
  fhirResources: await prisma.fHIRResource.findMany({ take: 20, orderBy: { createdAt: 'desc' } }),
}));

// 71. Master Patient Index (MPI)
router.get('/mpi', async (_req, res) => ok(res, await prisma.mPI_Match.findMany({ orderBy: { createdAt: 'desc' } })));

// 72. DMS
router.get('/dms', async (_req, res) => ok(res, await prisma.document.findMany({ take: 30, orderBy: { createdAt: 'desc' } })));

// 73. Mobile / PWA Companion
router.get('/mobile-pwa', async (_req, res) => ok(res, [
  { app: 'Doctor Rounds PWA', offlineSync: 'ENABLED', activeDevices: 24, version: '1.0.0' },
  { app: 'Nurse MAR PWA', offlineSync: 'ENABLED', activeDevices: 42, version: '1.0.0' },
  { app: 'Patient Portal PWA', offlineSync: 'CACHE_ONLY', activeDevices: 185, version: '1.0.0' },
]));

// 74. AI & Analytics Platform
router.get('/ai-platform', async (_req, res) => {
  const [totalAppts, noShows, erHigh] = await Promise.all([
    prisma.appointment.count(),
    prisma.appointment.count({ where: { status: 'NO_SHOW' } }),
    prisma.emergencyCase.count({ where: { triageLevel: { in: ['RED', 'ORANGE'] } } }),
  ]);
  const noShowRate = totalAppts > 0 ? ((noShows / totalAppts) * 100).toFixed(1) : '0.0';
  return ok(res, [
    { model: 'Appointment No-Show Risk', metric: `${noShowRate}% historical rate`, status: 'ACTIVE' },
    { model: 'ED Triage Priority Classifier', metric: `${erHigh} high-acuity case(s) flagged`, status: 'ACTIVE' },
    { model: 'CDSS Drug Interaction Engine', metric: 'Rule-based live check', status: 'ACTIVE' },
    { model: 'Ambient SOAP Summary Assist', metric: 'Draft mode ready', status: 'STANDBY' },
  ]);
});

// 75. IoT / Device Integration
router.get('/iot', async (_req, res) => ok(res, await prisma.deviceFeed.findMany({ take: 30, orderBy: { recordedAt: 'desc' } })));

// 76. CRM & Leads
router.get('/crm', async (_req, res) => ok(res, {
  leads: await prisma.lead.findMany({ orderBy: { createdAt: 'desc' } }),
  campaigns: await prisma.campaign.findMany({ orderBy: { createdAt: 'desc' } }),
}));

// 77. Patient Education
router.get('/patient-education', async (_req, res) => ok(res, [
  { topic: 'Hypertension Home Monitoring', audience: 'Cardiology', language: 'EN / BN', status: 'PUBLISHED' },
  { topic: 'Post-Discharge Wound Care', audience: 'Surgery', language: 'EN / BN', status: 'PUBLISHED' },
  { topic: 'Gestational Diabetes Diet Guide', audience: 'Maternity', language: 'EN / BN', status: 'PUBLISHED' },
]));

// 78. Referrals
router.get('/referrals', async (_req, res) => ok(res, await prisma.referral.findMany({ orderBy: { createdAt: 'desc' } })));

// 79. Health Packages
router.get('/health-packages', async (_req, res) => ok(res, await prisma.healthPackage.findMany({ orderBy: { price: 'asc' } })));

// 80. Recruitment / ATS
router.get('/recruitment', async (_req, res) => ok(res, await prisma.recruitment.findMany({ orderBy: { createdAt: 'desc' } })));

// 81. Training & Competency
router.get('/training', async (_req, res) => ok(res, await prisma.trainingRecord.findMany({ include: { employee: { select: { firstName: true, lastName: true, employeeCode: true } } }, take: 30 })));

// 82. Credentialing & Privileging
router.get('/credentialing', async (_req, res) => ok(res, {
  credentials: await prisma.credential.findMany({ include: { employee: { select: { firstName: true, lastName: true, employeeCode: true } } } }),
  privileges: await prisma.privilege.findMany({ include: { employee: { select: { firstName: true, lastName: true, employeeCode: true } } } }),
}));

// 83. Workforce Analytics
router.get('/workforce-analytics', async (_req, res) => {
  const [empCount, presentCount, leaveCount, payrollAgg] = await Promise.all([
    prisma.employee.count({ where: { status: 'ACTIVE' } }),
    prisma.attendance.count({ where: { status: 'PRESENT' } }),
    prisma.leaveRequest.count({ where: { status: 'APPROVED' } }),
    prisma.payroll.aggregate({ _sum: { grossSalary: true, netSalary: true } }),
  ]);
  return ok(res, [
    { metric: 'Active Headcount', value: empCount },
    { metric: 'Total Present Marks', value: presentCount },
    { metric: 'Approved Leaves', value: leaveCount },
    { metric: 'Gross Payroll Load', value: `$${Math.round(payrollAgg._sum.grossSalary ?? 0).toLocaleString()}` },
    { metric: 'Net Payroll Payout', value: `$${Math.round(payrollAgg._sum.netSalary ?? 0).toLocaleString()}` },
  ]);
});

// 84. Multi-Branch
router.get('/branches', async (_req, res) => ok(res, await prisma.branch.findMany({ include: { _count: { select: { users: true, departments: true, patients: true } } } })));

// 85. Offline Sync
router.get('/offline-sync', async (_req, res) => ok(res, [
  { store: 'Patients Directory Cache', status: 'SYNCED', strategy: 'Stale-While-Revalidate' },
  { store: 'Appointments Queue', status: 'SYNCED', strategy: 'Network-First + Retry' },
  { store: 'Drug Interaction Catalog', status: 'SYNCED', strategy: 'Cache-First' },
]));

// 86. Disaster Recovery & Continuity
router.get('/disaster-recovery', async (_req, res) => ok(res, {
  drills: await prisma.disasterRecoveryDrill.findMany({ orderBy: { drilledAt: 'desc' } }),
  backups: await prisma.backupLog.findMany({ orderBy: { createdAt: 'desc' }, take: 10 }),
}));

export default router;
