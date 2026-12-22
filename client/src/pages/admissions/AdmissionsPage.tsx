import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal, downloadAuthFile } from '../../components/ui/QuickModal';

export function AdmissionsPage() {
  const qc = useQueryClient();
  const [admitOpen, setAdmitOpen] = useState(false);
  const [dischargeTarget, setDischargeTarget] = useState<any | null>(null);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ patientId: '', bedId: '', diagnosis: '' });
  const [summary, setSummary] = useState('Discharged in stable condition.');

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ['admissions'],
    queryFn: () => apiFetch('/admissions'),
  });
  const { data: wards = [] } = useQuery<any[]>({
    queryKey: ['wards'],
    queryFn: () => apiFetch('/wards'),
  });
  const { data: patients = [] } = useQuery<any[]>({
    queryKey: ['patients-min'],
    queryFn: async () => {
      const r = await apiFetch<any>('/patients?limit=100');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });

  const availBeds = wards.flatMap((w: any) =>
    (w.beds ?? []).filter((b: any) => b.status === 'AVAILABLE').map((b: any) => ({ ...b, wardName: w.name }))
  );

  const admitMut = useMutation({
    mutationFn: () =>
      apiFetch('/admissions', {
        method: 'POST',
        body: JSON.stringify({
          patientId: form.patientId,
          ...(form.bedId ? { bedId: form.bedId } : {}),
          diagnosis: form.diagnosis,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admissions'] });
      qc.invalidateQueries({ queryKey: ['wards'] });
      setAdmitOpen(false);
      setErr('');
      setForm({ patientId: '', bedId: '', diagnosis: '' });
    },
    onError: (e: any) => setErr(e?.message || 'Admission failed'),
  });

  const dischargeMut = useMutation({
    mutationFn: () =>
      apiFetch(`/admissions/${dischargeTarget.id}/discharge`, {
        method: 'POST',
        body: JSON.stringify({ dischargeSummary: summary }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admissions'] });
      qc.invalidateQueries({ queryKey: ['wards'] });
      qc.invalidateQueries({ queryKey: ['invoices'] });
      setDischargeTarget(null);
      setSummary('Discharged in stable condition.');
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admissions &amp; Discharges</h1>
          <p className="text-sm text-slate-500">Admit patients to available beds, discharge with auto-invoicing, and download summaries.</p>
        </div>
        <button type="button" onClick={() => { setErr(''); setAdmitOpen(true); }} className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
          + Admit Patient
        </button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading admissions...</p> : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Patient</th>
                <th className="px-3 py-2">Ward / Bed</th>
                <th className="px-3 py-2">Diagnosis</th>
                <th className="px-3 py-2">Admitted</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((a: any) => (
                <tr key={a.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono text-xs">{a.admissionCode}</td>
                  <td className="px-3 py-2 font-medium">{a.patient ? `${a.patient.firstName} ${a.patient.lastName}` : a.patientId}</td>
                  <td className="px-3 py-2 text-xs">{a.bed?.ward?.name ?? ''} — {a.bed?.bedNumber ?? ''}</td>
                  <td className="px-3 py-2 text-xs max-w-xs truncate">{a.diagnosis ?? '—'}</td>
                  <td className="px-3 py-2 text-xs">{new Date(a.admittedAt).toLocaleDateString()}</td>
                  <td className="px-3 py-2"><Badge tone={a.status === 'DISCHARGED' ? 'emerald' : 'amber'}>{a.status}</Badge></td>
                  <td className="px-3 py-2 flex gap-2">
                    {a.status !== 'DISCHARGED' && (
                      <button type="button" onClick={() => setDischargeTarget(a)} className="px-2 py-1 text-xs rounded border border-emerald-300 text-emerald-700 hover:bg-emerald-50">
                        Discharge
                      </button>
                    )}
                    <button type="button" onClick={() => downloadAuthFile(`/api/admissions/${a.id}/discharge-pdf`, `discharge-${a.admissionCode}.pdf`)} className="text-xs text-blue-600 hover:underline">
                      PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {admitOpen && (
        <QuickModal title="Admit Patient" onClose={() => setAdmitOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); admitMut.mutate(); }}>
            {err && <p className="text-xs text-rose-600 bg-rose-50 p-2 rounded">{err}</p>}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Patient</label>
              <select required value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select patient...</option>
                {patients.map((p: any) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.patientCode})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Available Bed (optional — auto-assigns)</label>
              <select value={form.bedId} onChange={(e) => setForm({ ...form, bedId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Auto-assign first available bed</option>
                {availBeds.map((b: any) => <option key={b.id} value={b.id}>{b.wardName} — {b.bedNumber} (${b.dailyRate}/day)</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Admitting Diagnosis</label>
              <input required value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAdmitOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={admitMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Admit</button>
            </div>
          </form>
        </QuickModal>
      )}

      {dischargeTarget && (
        <QuickModal title={`Discharge — ${dischargeTarget.admissionCode}`} onClose={() => setDischargeTarget(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); dischargeMut.mutate(); }}>
            <p className="text-xs text-slate-500">This marks the bed as <strong>CLEANING</strong> and automatically creates an inpatient bed-charge invoice.</p>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Discharge Summary &amp; Instructions</label>
              <textarea required rows={4} value={summary} onChange={(e) => setSummary(e.target.value)} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDischargeTarget(null)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={dischargeMut.isPending} className="px-4 py-2 text-sm rounded-md bg-emerald-600 text-white">Confirm Discharge</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
