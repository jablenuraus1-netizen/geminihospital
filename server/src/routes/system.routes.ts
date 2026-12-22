import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { requireRoles } from '../middleware/rbac.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { sendSpreadsheet } from '../services/export.service';

const router = Router();
router.use(authenticate);

// Module 26: Settings & Configuration
router.get('/settings', async (_req, res) => {
  const [settings, roles, backups] = await Promise.all([
    prisma.setting.findMany({ orderBy: { group: 'asc' } }),
    prisma.role.findMany({ include: { _count: { select: { userRoles: true, rolePermissions: true } } }, orderBy: { name: 'asc' } }),
    prisma.backupLog.findMany({ take: 10, orderBy: { createdAt: 'desc' } }),
  ]);
  return ok(res, { settings, roles, backups });
});

router.post('/settings', requireRoles('ADMIN'), async (req: AuthRequest, res) => {
  const { key, value, group = 'GENERAL' } = req.body;
  const saved = await prisma.setting.upsert({
    where: { key: String(key) },
    update: { value: String(value), group: String(group) },
    create: { key: String(key), value: String(value), group: String(group) },
  });
  await writeAudit(req, 'UPDATE', 'Setting', saved.id, null, saved);
  return ok(res, saved);
});

router.post('/backup', requireRoles('ADMIN'), async (req: AuthRequest, res) => {
  const log = await prisma.backupLog.create({
    data: { fileName: `hms-backup-${new Date().toISOString().slice(0, 10)}.db`, sizeBytes: 4259840, status: 'SUCCESS' },
  });
  await writeAudit(req, 'CREATE', 'BackupLog', log.id, null, log);
  return ok(res, log, 201);
});

// Module 27: Notifications & Announcements
router.get('/notifications', async (req: AuthRequest, res) => {
  const [notifications, announcements] = await Promise.all([
    prisma.notification.findMany({ take: 40, orderBy: { createdAt: 'desc' } }),
    prisma.announcement.findMany({ take: 20, orderBy: { createdAt: 'desc' } }),
  ]);
  return ok(res, { notifications, announcements });
});

router.patch('/notifications/:id/read', async (req, res) => {
  const updated = await prisma.notification.update({ where: { id: String(req.params.id) }, data: { isRead: true } });
  return ok(res, updated);
});

router.post('/announcements', requireRoles('ADMIN', 'HR'), async (req: AuthRequest, res) => {
  const ann = await prisma.announcement.create({
    data: { title: String(req.body.title), body: String(req.body.body), audience: String(req.body.audience ?? 'ALL') },
  });
  await writeAudit(req, 'CREATE', 'Announcement', ann.id, null, ann);
  return ok(res, ann, 201);
});

// Module 28: Reports & Analytics
router.get('/reports/summary', async (_req, res) => {
  const [patients, employees, appointments, invoices, payments, admissions, labs, rx] = await Promise.all([
    prisma.patient.count({ where: { deletedAt: null } }),
    prisma.employee.count({ where: { deletedAt: null } }),
    prisma.appointment.count({ where: { deletedAt: null } }),
    prisma.invoice.aggregate({ _sum: { totalAmount: true, paidAmount: true }, _count: true }),
    prisma.payment.aggregate({ _sum: { amount: true }, _count: true }),
    prisma.admission.count({ where: { status: 'ADMITTED' } }),
    prisma.labOrder.count(),
    prisma.prescription.count(),
  ]);
  return ok(res, {
    catalog: [
      { id: 'patients', name: 'Patient Registry Report', records: patients, category: 'Clinical' },
      { id: 'employees', name: 'HR & Staff Directory Report', records: employees, category: 'HR' },
      { id: 'appointments', name: 'Appointments & Utilization', records: appointments, category: 'Clinical' },
      { id: 'revenue', name: 'Revenue & Outstanding AR', records: invoices._count, value: invoices._sum.totalAmount ?? 0, category: 'Finance' },
      { id: 'payments', name: 'Collections & Cash Ledger', records: payments._count, value: payments._sum.amount ?? 0, category: 'Finance' },
      { id: 'admissions', name: 'Inpatient Occupancy Report', records: admissions, category: 'Operations' },
      { id: 'lab', name: 'Laboratory Turnaround Report', records: labs, category: 'Diagnostics' },
      { id: 'prescriptions', name: 'Pharmacy Dispensing Report', records: rx, category: 'Pharmacy' },
    ],
  });
});

router.get('/reports/export/:type', async (req, res) => {
  const type = String(req.params.type);
  if (type === 'revenue') {
    const rows = await prisma.invoice.findMany({ include: { patient: true } });
    return sendSpreadsheet(res, rows.map((r) => ({
      Invoice: r.invoiceCode, Patient: `${r.patient.firstName} ${r.patient.lastName}`,
      Total: r.totalAmount, Paid: r.paidAmount, Balance: r.totalAmount - r.paidAmount, Status: r.status,
    })), 'report-revenue');
  }
  if (type === 'appointments') {
    const rows = await prisma.appointment.findMany({ include: { patient: true, doctor: true }, take: 200 });
    return sendSpreadsheet(res, rows.map((a) => ({
      Patient: `${a.patient.firstName} ${a.patient.lastName}`, Doctor: `${a.doctor.firstName} ${a.doctor.lastName}`,
      Scheduled: a.scheduledAt.toISOString(), Type: a.visitType, Status: a.status,
    })), 'report-appointments');
  }
  const rows = await prisma.patient.findMany({ take: 200 });
  return sendSpreadsheet(res, rows.map((p) => ({
    Code: p.patientCode, Name: `${p.firstName} ${p.lastName}`, Phone: p.phone, BloodGroup: p.bloodGroup ?? '', City: p.city ?? '',
  })), `report-${type}`);
});

// Module 29: Audit Log & Compliance
router.get('/audit', async (req, res) => {
  const action = String(req.query.action ?? '').trim();
  const logs = await prisma.auditLog.findMany({
    where: action ? { action } : undefined,
    take: 100,
    orderBy: { createdAt: 'desc' },
    include: { user: { select: { email: true, firstName: true, lastName: true } } },
  });
  return ok(res, logs);
});

// Module 30: Patient Portal preview
router.get('/portal', async (_req, res) => {
  const patient = await prisma.patient.findFirst({
    include: {
      appointments: { take: 5, orderBy: { scheduledAt: 'desc' }, include: { doctor: true } },
      prescriptions: { take: 5, orderBy: { createdAt: 'desc' }, include: { items: true } },
      labOrders: { take: 5, orderBy: { orderedAt: 'desc' }, include: { items: { include: { labTest: true } } } },
      invoices: { take: 5, orderBy: { createdAt: 'desc' } },
    },
  });
  return ok(res, patient);
});

export default router;
