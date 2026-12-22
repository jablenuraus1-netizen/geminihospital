import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

const NEXT_STATUS: Record<string, string[]> = {
  SCHEDULED: ['CONFIRMED', 'CHECKED_IN', 'CANCELLED'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED'],
  CHECKED_IN: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED'],
};

const tone = (s: string): 'emerald' | 'amber' | 'rose' | 'blue' | 'neutral' => {
  if (['COMPLETED', 'CONFIRMED'].includes(s)) return 'emerald';
  if (['SCHEDULED', 'CHECKED_IN', 'IN_PROGRESS'].includes(s)) return 'amber';
  if (['CANCELLED', 'NO_SHOW'].includes(s)) return 'rose';
  return 'neutral';
};

export function AppointmentsPage() {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const preDoctorId = searchParams.get('doctorId') || '';
  const [open, setOpen] = useState(Boolean(preDoctorId));
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ patientId: '', doctorId: preDoctorId, scheduledAt: '', reason: '' });

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ['appointments'],
    queryFn: () => apiFetch('/appointments'),
  });
  const { data: patients = [] } = useQuery<any[]>({
    queryKey: ['patients-min'],
    queryFn: async () => {
      const r = await apiFetch<any>('/patients');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });
  const { data: employees = [] } = useQuery<any[]>({
    queryKey: ['employees-min'],
    queryFn: async () => {
      const r = await apiFetch<any>('/employees');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiFetch('/appointments', {
        method: 'POST',
        body: JSON.stringify({
          patientId: form.patientId,
          doctorId: form.doctorId,
          scheduledAt: new Date(form.scheduledAt).toISOString(),
          ...(form.reason.trim() ? { reason: form.reason.trim() } : {}),
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      setOpen(false);
      setErr('');
      setForm({ patientId: '', doctorId: '', scheduledAt: '', reason: '' });
    },
    onError: (e: any) => setErr(e?.message || 'Failed to book appointment'),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/appointments/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['appointments'] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Appointments</h1>
          <p className="text-sm text-slate-500">Schedule OPD visits and manage queue status transitions.</p>
        </div>
        <button
          type="button"
          onClick={() => { setErr(''); setOpen(true); }}
          className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
        >
          + Book Appointment
        </button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? (
          <p className="text-sm text-slate-500">Loading appointments...</p>
        ) : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Q#</th>
                <th className="px-3 py-2">Patient</th>
                <th className="px-3 py-2">Doctor</th>
                <th className="px-3 py-2">Scheduled</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((a: any) => (
                <tr key={a.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono">{a.queueNumber ?? '—'}</td>
                  <td className="px-3 py-2">{a.patient ? `${a.patient.firstName} ${a.patient.lastName}` : a.patientId}</td>
                  <td className="px-3 py-2">{a.doctor ? `${a.doctor.firstName} ${a.doctor.lastName}` : a.doctorId}</td>
                  <td className="px-3 py-2">{new Date(a.scheduledAt).toLocaleString()}</td>
                  <td className="px-3 py-2"><Badge tone={tone(a.status)}>{a.status}</Badge></td>
                  <td className="px-3 py-2 flex flex-wrap gap-1">
                    {(NEXT_STATUS[a.status] ?? []).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => statusMut.mutate({ id: a.id, status: st })}
                        className="px-2 py-1 text-xs rounded border border-slate-300 hover:bg-slate-100"
                      >
                        {st.replace('_', ' ')}
                      </button>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title="Book Appointment" onClose={() => setOpen(false)}>
          <form
            className="space-y-3"
            onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}
          >
            {err && <p className="text-xs text-rose-600 bg-rose-50 p-2 rounded">{err}</p>}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Patient</label>
              <select required value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select patient...</option>
                {patients.map((p: any) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.patientCode})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Doctor</label>
              <select required value={form.doctorId} onChange={(e) => setForm({ ...form, doctorId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select doctor...</option>
                {employees.map((d: any) => <option key={d.id} value={d.id}>{d.firstName} {d.lastName} — {d.designation ?? d.specialization ?? ''}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Date &amp; Time</label>
              <input required type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Reason (optional)</label>
              <input type="text" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" placeholder="Follow-up, chest pain, etc." />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={createMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50">
                {createMut.isPending ? 'Saving...' : 'Book'}
              </button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
