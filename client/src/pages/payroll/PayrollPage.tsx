import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal, downloadAuthFile } from '../../components/ui/QuickModal';

export function PayrollPage() {
  const qc = useQueryClient();
  const now = new Date();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ['payroll'],
    queryFn: () => apiFetch('/payroll'),
  });

  const genMut = useMutation({
    mutationFn: () => apiFetch('/payroll/generate', { method: 'POST', body: JSON.stringify({ month: Number(month), year: Number(year) }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['payroll'] }); setOpen(false); },
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/payroll/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payroll'] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Payroll</h1>
          <p className="text-sm text-slate-500">Generate monthly payroll runs, approve/pay, download payslips, and export bank CSV.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => downloadAuthFile('/api/payroll/export/bank-csv', 'payroll-bank-export.csv')} className="px-3 py-2 text-sm rounded-md border border-slate-300 bg-white hover:bg-slate-50">Bank CSV</button>
          <button type="button" onClick={() => setOpen(true)} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white font-medium">+ Generate Payroll</button>
        </div>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading payroll...</p> : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Employee</th>
                <th className="px-3 py-2">Period</th>
                <th className="px-3 py-2">Gross</th>
                <th className="px-3 py-2">Net</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p: any) => (
                <tr key={p.id} className="border-b border-slate-100">
                  <td className="px-3 py-2 font-medium">{p.employee?.firstName} {p.employee?.lastName}</td>
                  <td className="px-3 py-2 font-mono text-xs">{p.month}/{p.year}</td>
                  <td className="px-3 py-2">${Number(p.grossSalary).toFixed(2)}</td>
                  <td className="px-3 py-2 font-semibold">${Number(p.netSalary).toFixed(2)}</td>
                  <td className="px-3 py-2"><Badge tone={p.status === 'PAID' ? 'emerald' : p.status === 'APPROVED' ? 'blue' : 'amber'}>{p.status}</Badge></td>
                  <td className="px-3 py-2 flex flex-wrap gap-1.5">
                    {p.status === 'DRAFT' && <button type="button" onClick={() => statusMut.mutate({ id: p.id, status: 'APPROVED' })} className="px-2 py-1 text-xs rounded border border-blue-300 text-blue-700 hover:bg-blue-50">Approve</button>}
                    {p.status !== 'PAID' && <button type="button" onClick={() => statusMut.mutate({ id: p.id, status: 'PAID' })} className="px-2 py-1 text-xs rounded border border-emerald-300 text-emerald-700 hover:bg-emerald-50">Mark Paid</button>}
                    <button type="button" onClick={() => downloadAuthFile(`/api/payroll/${p.id}/payslip`, `payslip-${p.employee?.employeeCode ?? p.id}-${p.year}-${p.month}.pdf`)} className="text-xs text-blue-600 hover:underline px-1">Payslip PDF</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title="Generate Monthly Payroll" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); genMut.mutate(); }}>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="block text-xs font-medium text-slate-600 mb-1">Month (1–12)</label><input required type="number" min={1} max={12} value={month} onChange={(e) => setMonth(Number(e.target.value))} className="w-full border rounded-md px-3 py-2 text-sm" /></div>
              <div><label className="block text-xs font-medium text-slate-600 mb-1">Year</label><input required type="number" min={2020} max={2035} value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-full border rounded-md px-3 py-2 text-sm" /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={genMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">{genMut.isPending ? 'Generating...' : 'Generate'}</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
