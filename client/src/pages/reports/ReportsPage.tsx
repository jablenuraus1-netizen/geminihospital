import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { downloadAuthFile } from '../../components/ui/QuickModal';

const EXPORTS = [
  {
    title: 'Patients Directory (CSV)',
    desc: 'Export all registered patients with codes, contact info, gender, blood group, and city.',
    url: '/api/patients/export/csv',
    filename: 'patients-export.csv',
    badge: 'Patients',
  },
  {
    title: 'Staff & Doctors Roster (CSV)',
    desc: 'Export active and inactive staff with departments, designations, and base salaries.',
    url: '/api/employees/export/csv',
    filename: 'employees-export.csv',
    badge: 'HR',
  },
  {
    title: 'Invoices & Billing Ledger (CSV)',
    desc: 'Export all tax invoices, totals, paid amounts, and payment statuses.',
    url: '/api/billing/export/csv',
    filename: 'invoices-export.csv',
    badge: 'Finance',
  },
  {
    title: 'Daily Attendance Log (CSV)',
    desc: 'Export the latest 500 staff attendance entries and overtime hours.',
    url: '/api/attendance/export/csv',
    filename: 'attendance-export.csv',
    badge: 'HR',
  },
  {
    title: 'Payroll Bank Transfer File (CSV)',
    desc: 'Export payroll disbursement summary ready for bank upload.',
    url: '/api/payroll/export/bank-csv',
    filename: 'payroll-bank-export.csv',
    badge: 'Payroll',
  },
];

export function ReportsPage() {
  const { data: patients } = useQuery<any>({ queryKey: ['rep-pat'], queryFn: () => apiFetch('/patients?limit=1') });
  const { data: employees } = useQuery<any>({ queryKey: ['rep-emp'], queryFn: () => apiFetch('/employees?limit=1') });
  const { data: invoices = [] } = useQuery<any[]>({ queryKey: ['rep-inv'], queryFn: () => apiFetch('/billing/invoices') });
  const { data: appointments = [] } = useQuery<any[]>({ queryKey: ['rep-app'], queryFn: () => apiFetch('/appointments') });

  const totalRevenue = invoices.reduce((s, i) => s + Number(i.paidAmount ?? 0), 0);
  const totalDue = invoices.reduce((s, i) => s + Math.max(0, Number(i.totalAmount ?? 0) - Number(i.paidAmount ?? 0)), 0);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Reports &amp; Export Center</h1>
        <p className="text-sm text-slate-500">Live hospital totals and one-click CSV downloads across core modules.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="p-4">
          <p className="text-xs uppercase text-slate-500">Total Patients</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{patients?.total ?? '—'}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-slate-500">Total Staff</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{employees?.total ?? '—'}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-slate-500">Collected Revenue</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">${totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-slate-500">Outstanding Balance</p>
          <p className="text-2xl font-bold text-amber-700 mt-1">${totalDue.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {EXPORTS.map((ex) => (
          <Card key={ex.url} className="p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">{ex.title}</h2>
                <Badge tone="blue">{ex.badge}</Badge>
              </div>
              <p className="text-xs text-slate-500">{ex.desc}</p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => downloadAuthFile(ex.url, ex.filename)}
                className="px-3 py-1.5 text-sm font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white"
              >
                Download CSV
              </button>
            </div>
          </Card>
        ))}

        <Card className="p-4 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">Appointments Snapshot</h2>
              <Badge tone="emerald">Live</Badge>
            </div>
            <p className="text-xs text-slate-500">
              {appointments.length} total appointments loaded ({appointments.filter((a: any) => a.status === 'COMPLETED').length} completed, {appointments.filter((a: any) => a.status === 'SCHEDULED').length} scheduled).
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
