import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { requireRoles } from '../middleware/rbac.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { streamHospitalPdf } from '../services/pdf.service';
import { sendSpreadsheet } from '../services/export.service';
import { payrollGenerateSchema } from '../validators/phase1.validators';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res) => {
  const month = req.query.month ? Number(req.query.month) : undefined;
  const year = req.query.year ? Number(req.query.year) : undefined;
  const items = await prisma.payroll.findMany({
    where: { ...(month ? { month } : {}), ...(year ? { year } : {}) },
    include: { employee: { select: { firstName: true, lastName: true, employeeCode: true, bankAccount: true } } },
    orderBy: [{ year: 'desc' }, { month: 'desc' }],
  });
  return ok(res, items);
});

router.post('/generate', requireRoles('ADMIN', 'HR', 'ACCOUNTANT'), validateBody(payrollGenerateSchema), async (req: AuthRequest, res) => {
  const { month, year } = req.body as { month: number; year: number };
  const employees = await prisma.employee.findMany({ where: { deletedAt: null, status: 'ACTIVE' } });
  const generated = [];
  for (const emp of employees) {
    const allowances = Math.round(emp.baseSalary * 0.15);
    const grossSalary = emp.baseSalary + allowances;
    const taxDeduction = Math.round(grossSalary * 0.08);
    const pfDeduction = Math.round(emp.baseSalary * 0.05);
    const netSalary = grossSalary - taxDeduction - pfDeduction;
    const p = await prisma.payroll.upsert({
      where: { employeeId_month_year: { employeeId: emp.id, month, year } },
      update: {},
      create: { employeeId: emp.id, month, year, baseSalary: emp.baseSalary, allowances, grossSalary, taxDeduction, pfDeduction, netSalary, status: 'DRAFT' },
    });
    generated.push(p);
  }
  await writeAudit(req, 'CREATE', 'PayrollBatch', `${year}-${month}`, null, { count: generated.length });
  return ok(res, { count: generated.length, month, year }, 201);
});

router.patch('/:id/status', requireRoles('ADMIN', 'HR', 'ACCOUNTANT'), async (req: AuthRequest, res) => {
  const status = String(req.body.status ?? '');
  if (!['APPROVED', 'PAID'].includes(status)) return fail(res, 'Invalid payroll status transition', 400);
  const updated = await prisma.payroll.update({
    where: { id: String(req.params.id) },
    data: { status, ...(status === 'PAID' ? { paidAt: new Date() } : {}) },
  });
  await writeAudit(req, 'UPDATE', 'Payroll', updated.id, null, updated);
  return ok(res, updated);
});

router.get('/:id/payslip', async (req, res) => {
  const p = await prisma.payroll.findUnique({ where: { id: String(req.params.id) }, include: { employee: true } });
  if (!p) return fail(res, 'Payroll record not found', 404);
  streamHospitalPdf(res, `payslip-${p.employee.employeeCode}-${p.year}-${p.month}`, `Salary Payslip (${p.month}/${p.year})`, (doc) => {
    doc.text(`Employee: ${p.employee.firstName} ${p.employee.lastName} (${p.employee.employeeCode})`);
    doc.text(`Designation: ${p.employee.designation}`);
    doc.text(`Bank Account: ${p.employee.bankAccount ?? 'N/A'}`);
    doc.moveDown();
    doc.text(`Base Salary: $${p.baseSalary.toFixed(2)}`);
    doc.text(`Allowances: $${p.allowances.toFixed(2)}`);
    doc.text(`Gross Salary: $${p.grossSalary.toFixed(2)}`);
    doc.text(`Tax Deduction: -$${p.taxDeduction.toFixed(2)}`);
    doc.text(`PF Deduction: -$${p.pfDeduction.toFixed(2)}`);
    doc.moveDown();
    doc.font('Helvetica-Bold').fontSize(12).text(`Net Payable: $${p.netSalary.toFixed(2)}`);
  });
});

router.get('/export/bank-csv', requireRoles('ADMIN', 'HR', 'ACCOUNTANT'), async (_req, res) => {
  const rows = await prisma.payroll.findMany({ include: { employee: true } });
  sendSpreadsheet(
    res,
    rows.map((p) => ({
      EmployeeCode: p.employee.employeeCode,
      Name: `${p.employee.firstName} ${p.employee.lastName}`,
      BankAccount: p.employee.bankAccount ?? '',
      Period: `${p.month}/${p.year}`,
      NetSalary: p.netSalary,
      Status: p.status,
    })),
    'payroll-bank-export',
  );
});

export default router;
