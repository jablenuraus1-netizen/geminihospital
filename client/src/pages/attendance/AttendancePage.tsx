import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal, downloadAuthFile } from '../../components/ui/QuickModal';

export function AttendancePage() {
  const qc = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ employeeId: '', date: today, status: 'PRESENT', overtime: 0, notes: '' });

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ['attendance', date],
    queryFn: () => apiFetch(`/attendance?date=${date}`),
  });
  const { data: employees = [] } = useQuery<any[]>({
    queryKey: ['employees-min'],
    queryFn: async () => {
      const r = await apiFetch<any>('/employees?limit=100');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });

  const saveMut = useMutation({
    mutationFn: () => apiFetch('/attendance', { method: 'POST', body: JSON.stringify({ ...form, overtime: Number(form.overtime) }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance'] });
      setOpen(false);
    },
  });

  const tone = (s: string): 'emerald' | 'amber' | 'rose' | 'blue' =>
    s === 'PRESENT' ? 'emerald' : s === 'LATE' ? 'amber' : s === 'ABSENT' ? 'rose' : 'blue';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Attendance</h1>
          <p className="text-sm text-slate-500">Mark daily staff attendance, log overtime, and export CSV.</p>
        </div>
        <div className="flex items-center gap-2">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="border rounded-md px-3 py-1.5 text-sm bg-white" />
          <button type="button" onClick={() => downloadAuthFile('/api/attendance/export/csv', 'attendance-export.csv')} className="px-3 py-2 text-sm rounded-md border border-slate-300 bg-white hover:bg-slate-50">Export CSV</button>
          <button type="button" onClick={() => { setForm({ ...form, date }); setOpen(true); }} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">+ Mark Attendance</button>
        </div>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading attendance...</p> : items.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-6">No attendance logged for {date}.</p>
        ) : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Employee</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Overtime (hrs)</th>
                <th className="px-3 py-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r: any) => (
                <tr key={r.id} className="border-b border-slate-100">
                  <td className="px-3 py-2 font-mono text-xs">{r.employee?.employeeCode}</td>
                  <td className="px-3 py-2 font-medium">{r.employee?.firstName} {r.employee?.lastName}</td>
                  <td className="px-3 py-2"><Badge tone={tone(r.status)}>{r.status}</Badge></td>
                  <td className="px-3 py-2">{r.overtime ?? 0}</td>
                  <td className="px-3 py-2 text-xs text-slate-500">{r.notes ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title="Mark Attendance" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); saveMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Employee</label>
              <select required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select employee...</option>
                {employees.map((e: any) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeCode})</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
                <input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                  <option value="PRESENT">PRESENT</option>
                  <option value="LATE">LATE</option>
                  <option value="ABSENT">ABSENT</option>
                  <option value="HALF_DAY">HALF_DAY</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Overtime Hours</label>
              <input type="number" min={0} step="0.5" value={form.overtime} onChange={(e) => setForm({ ...form, overtime: Number(e.target.value) })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Notes</label>
              <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={saveMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Save</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
