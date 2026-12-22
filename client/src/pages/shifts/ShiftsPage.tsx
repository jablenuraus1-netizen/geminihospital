import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

export function ShiftsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ employeeId: '', date: new Date().toISOString().slice(0, 10), shiftType: 'MORNING', startTime: '08:00', endTime: '16:00' });

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ['shifts'],
    queryFn: () => apiFetch('/shifts'),
  });
  const { data: employees = [] } = useQuery<any[]>({
    queryKey: ['employees-min'],
    queryFn: async () => {
      const r = await apiFetch<any>('/employees?limit=100');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });

  const createMut = useMutation({
    mutationFn: () => apiFetch('/shifts', { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['shifts'] }); setOpen(false); setErr(''); },
    onError: (e: any) => setErr(e?.message || 'Failed to assign shift'),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/shifts/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shifts'] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Shifts &amp; Duty Roster</h1>
          <p className="text-sm text-slate-500">Assign shifts with automatic conflict detection.</p>
        </div>
        <button type="button" onClick={() => { setErr(''); setOpen(true); }} className="px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-medium">+ Assign Shift</button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading shifts...</p> : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Employee</th>
                <th className="px-3 py-2">Shift</th>
                <th className="px-3 py-2">Hours</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((s: any) => (
                <tr key={s.id} className="border-b border-slate-100">
                  <td className="px-3 py-2">{new Date(s.date).toLocaleDateString()}</td>
                  <td className="px-3 py-2 font-medium">{s.employee?.firstName} {s.employee?.lastName}</td>
                  <td className="px-3 py-2"><Badge tone="blue">{s.shiftType}</Badge></td>
                  <td className="px-3 py-2 text-xs">{s.startTime} – {s.endTime}</td>
                  <td className="px-3 py-2"><Badge tone="emerald">{s.status}</Badge></td>
                  <td className="px-3 py-2">
                    <button type="button" onClick={() => delMut.mutate(s.id)} className="px-2 py-1 text-xs rounded border border-rose-300 text-rose-700 hover:bg-rose-50">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title="Assign Shift" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}>
            {err && <p className="text-xs text-rose-600 bg-rose-50 p-2 rounded">{err}</p>}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Employee</label>
              <select required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select employee...</option>
                {employees.map((e: any) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
                <input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Shift Type</label>
                <select value={form.shiftType} onChange={(e) => setForm({ ...form, shiftType: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                  <option value="MORNING">MORNING</option>
                  <option value="EVENING">EVENING</option>
                  <option value="NIGHT">NIGHT</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Start Time</label>
                <input required type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">End Time</label>
                <input required type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={createMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Assign</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
