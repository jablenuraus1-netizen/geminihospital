import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

export function SurgeryPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ patientId: '', theaterId: '', procedureName: '', scheduledAt: '', durationMin: 90 });

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ['surgeries'],
    queryFn: () => apiFetch('/surgery'),
  });
  const { data: theaters = [] } = useQuery<any[]>({
    queryKey: ['theaters'],
    queryFn: () => apiFetch('/surgery/theaters'),
  });
  const { data: patients = [] } = useQuery<any[]>({
    queryKey: ['patients-min'],
    queryFn: async () => {
      const r = await apiFetch<any>('/patients');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiFetch('/surgery', {
        method: 'POST',
        body: JSON.stringify({ ...form, scheduledAt: new Date(form.scheduledAt).toISOString(), durationMin: Number(form.durationMin) }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['surgeries'] });
      setOpen(false);
      setForm({ patientId: '', theaterId: '', procedureName: '', scheduledAt: '', durationMin: 90 });
    },
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/surgery/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['surgeries'] }),
  });

  const tone = (s: string): 'emerald' | 'amber' | 'rose' | 'blue' =>
    s === 'COMPLETED' ? 'emerald' : s === 'CANCELLED' ? 'rose' : s === 'IN_PROGRESS' ? 'amber' : 'blue';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Surgery &amp; Operating Theater</h1>
          <p className="text-sm text-slate-500">Schedule procedures across operating theaters and track OT status.</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
          + Schedule Surgery
        </button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading surgeries...</p> : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Patient</th>
                <th className="px-3 py-2">Procedure</th>
                <th className="px-3 py-2">Theater</th>
                <th className="px-3 py-2">Scheduled</th>
                <th className="px-3 py-2">Duration</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Update</th>
              </tr>
            </thead>
            <tbody>
              {items.map((s: any) => (
                <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2">{s.patient ? `${s.patient.firstName} ${s.patient.lastName}` : s.patientId}</td>
                  <td className="px-3 py-2">{s.procedureName}</td>
                  <td className="px-3 py-2">{s.theater?.name ?? s.theaterId}</td>
                  <td className="px-3 py-2">{new Date(s.scheduledAt).toLocaleString()}</td>
                  <td className="px-3 py-2">{s.durationMin} min</td>
                  <td className="px-3 py-2"><Badge tone={tone(s.status)}>{s.status}</Badge></td>
                  <td className="px-3 py-2">
                    <select
                      value={s.status}
                      onChange={(e) => statusMut.mutate({ id: s.id, status: e.target.value })}
                      className="text-xs border rounded px-2 py-1"
                    >
                      <option value="SCHEDULED">SCHEDULED</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="COMPLETED">COMPLETED</option>
                      <option value="CANCELLED">CANCELLED</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title="Schedule Surgery" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Patient</label>
              <select required value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select patient...</option>
                {patients.map((p: any) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.patientCode})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Operating Theater</label>
              <select required value={form.theaterId} onChange={(e) => setForm({ ...form, theaterId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select theater...</option>
                {theaters.map((t: any) => <option key={t.id} value={t.id}>{t.name} ({t.specialty ?? 'General'})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Procedure Name</label>
              <input required type="text" value={form.procedureName} onChange={(e) => setForm({ ...form, procedureName: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Date &amp; Time</label>
                <input required type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Duration (min)</label>
                <input required type="number" min={15} step={15} value={form.durationMin} onChange={(e) => setForm({ ...form, durationMin: Number(e.target.value) })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={createMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Schedule</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
