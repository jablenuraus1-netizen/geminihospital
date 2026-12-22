import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

export function RadiologyPage() {
  const qc = useQueryClient();
  const [orderOpen, setOrderOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<any | null>(null);
  const [form, setForm] = useState({ patientId: '', modality: 'XRAY', studyName: '', price: 85 });
  const [reportText, setReportText] = useState('');

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ['radiology'],
    queryFn: () => apiFetch('/radiology'),
  });
  const { data: patients = [] } = useQuery<any[]>({
    queryKey: ['patients-min'],
    queryFn: async () => {
      const r = await apiFetch<any>('/patients');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });

  const createMut = useMutation({
    mutationFn: () => apiFetch('/radiology', { method: 'POST', body: JSON.stringify({ ...form, price: Number(form.price) }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['radiology'] });
      setOrderOpen(false);
      setForm({ patientId: '', modality: 'XRAY', studyName: '', price: 85 });
    },
  });

  const reportMut = useMutation({
    mutationFn: () => apiFetch(`/radiology/${reportTarget.id}/report`, { method: 'PATCH', body: JSON.stringify({ reportText }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['radiology'] });
      setReportTarget(null);
      setReportText('');
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Radiology &amp; Imaging</h1>
          <p className="text-sm text-slate-500">Order imaging studies and enter radiologist reports.</p>
        </div>
        <button type="button" onClick={() => setOrderOpen(true)} className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
          + New Order
        </button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading radiology orders...</p> : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Patient</th>
                <th className="px-3 py-2">Modality</th>
                <th className="px-3 py-2">Study</th>
                <th className="px-3 py-2">Price</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r: any) => (
                <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2">{r.patient ? `${r.patient.firstName} ${r.patient.lastName}` : r.patientId}</td>
                  <td className="px-3 py-2"><Badge tone="blue">{r.modality}</Badge></td>
                  <td className="px-3 py-2">{r.studyName}</td>
                  <td className="px-3 py-2">${Number(r.price).toFixed(2)}</td>
                  <td className="px-3 py-2"><Badge tone={r.status === 'REPORTED' ? 'emerald' : 'amber'}>{r.status}</Badge></td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => { setReportTarget(r); setReportText(r.reportText ?? ''); }}
                      className="px-2 py-1 text-xs rounded border border-slate-300 hover:bg-slate-100"
                    >
                      {r.reportText ? 'Edit Report' : 'Write Report'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {orderOpen && (
        <QuickModal title="New Radiology Order" onClose={() => setOrderOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Patient</label>
              <select required value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select patient...</option>
                {patients.map((p: any) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.patientCode})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Modality</label>
              <select value={form.modality} onChange={(e) => setForm({ ...form, modality: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="XRAY">X-Ray</option>
                <option value="CT">CT</option>
                <option value="MRI">MRI</option>
                <option value="USG">Ultrasound</option>
                <option value="MAMMO">Mammography</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Study Name</label>
              <input required type="text" value={form.studyName} onChange={(e) => setForm({ ...form, studyName: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" placeholder="Chest PA View, Brain CT..." />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Price ($)</label>
              <input required type="number" min={0} step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOrderOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={createMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Create Order</button>
            </div>
          </form>
        </QuickModal>
      )}

      {reportTarget && (
        <QuickModal title={`Radiology Report — ${reportTarget.studyName}`} onClose={() => setReportTarget(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); reportMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Findings &amp; Impression</label>
              <textarea required rows={5} value={reportText} onChange={(e) => setReportText(e.target.value)} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReportTarget(null)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={reportMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Save Report</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
