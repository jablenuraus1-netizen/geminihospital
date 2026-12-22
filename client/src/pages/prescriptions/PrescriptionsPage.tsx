import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal, downloadAuthFile } from '../../components/ui/QuickModal';

export function PrescriptionsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [patientId, setPatientId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([
    { medicineName: '', dosage: '500mg', frequency: 'BID', duration: '5 days', quantity: 10, route: 'ORAL' },
  ]);

  const { data: rxList = [], isLoading } = useQuery<any[]>({
    queryKey: ['prescriptions'],
    queryFn: () => apiFetch('/prescriptions'),
  });
  const { data: medicines = [] } = useQuery<any[]>({
    queryKey: ['rx-medicines'],
    queryFn: () => apiFetch('/prescriptions/medicines'),
  });
  const { data: patients = [] } = useQuery<any[]>({
    queryKey: ['patients-min'],
    queryFn: async () => {
      const r = await apiFetch<any>('/patients?limit=100');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });
  const { data: employees = [] } = useQuery<any[]>({
    queryKey: ['employees-min'],
    queryFn: async () => {
      const r = await apiFetch<any>('/employees?limit=100');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiFetch('/prescriptions', {
        method: 'POST',
        body: JSON.stringify({
          patientId,
          doctorId,
          notes: notes.trim() || undefined,
          items: items.map((it) => ({ ...it, quantity: Number(it.quantity) })),
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prescriptions'] });
      setOpen(false);
      setErr('');
      setWarnings([]);
      setNotes('');
      setItems([{ medicineName: '', dosage: '500mg', frequency: 'BID', duration: '5 days', quantity: 10, route: 'ORAL' }]);
    },
    onError: (e: any) => setErr(e?.message || 'Failed to create prescription'),
  });

  const dispenseMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/prescriptions/${id}/dispense`, { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['prescriptions'] }),
  });

  const checkInteractions = async () => {
    const names = items.map((i) => i.medicineName.trim()).filter(Boolean);
    if (names.length < 2) { setWarnings([]); return; }
    try {
      const res = await apiFetch<{ warnings: string[] }>('/prescriptions/check-interactions', {
        method: 'POST',
        body: JSON.stringify({ medicines: names }),
      });
      setWarnings(res?.warnings ?? []);
    } catch {
      setWarnings([]);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Prescriptions (Rx)</h1>
          <p className="text-sm text-slate-500">Write e-prescriptions, check drug interactions, dispense, and export PDF.</p>
        </div>
        <button type="button" onClick={() => { setErr(''); setWarnings([]); setOpen(true); }} className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
          + New Prescription
        </button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading prescriptions...</p> : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Patient</th>
                <th className="px-3 py-2">Doctor</th>
                <th className="px-3 py-2">Medications</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rxList.map((rx: any) => (
                <tr key={rx.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 text-xs">{new Date(rx.createdAt).toLocaleDateString()}</td>
                  <td className="px-3 py-2 font-medium">{rx.patient ? `${rx.patient.firstName} ${rx.patient.lastName}` : rx.patientId}</td>
                  <td className="px-3 py-2">Dr. {rx.doctor?.firstName} {rx.doctor?.lastName}</td>
                  <td className="px-3 py-2 text-xs">{(rx.items ?? []).map((i: any) => `${i.medicineName} (${i.dosage})`).join(', ')}</td>
                  <td className="px-3 py-2"><Badge tone={rx.status === 'DISPENSED' ? 'emerald' : 'amber'}>{rx.status}</Badge></td>
                  <td className="px-3 py-2 flex gap-2">
                    {rx.status !== 'DISPENSED' && (
                      <button type="button" onClick={() => dispenseMut.mutate(rx.id)} className="px-2 py-1 text-xs rounded border border-emerald-300 text-emerald-700 hover:bg-emerald-50">
                        Dispense
                      </button>
                    )}
                    <button type="button" onClick={() => downloadAuthFile(`/api/prescriptions/${rx.id}/pdf`, `rx-${rx.patient?.patientCode ?? rx.id}.pdf`)} className="text-xs text-blue-600 hover:underline">
                      PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title="New Prescription" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}>
            {err && <p className="text-xs text-rose-600 bg-rose-50 p-2 rounded">{err}</p>}
            {warnings.length > 0 && (
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 p-2 rounded space-y-1">
                {warnings.map((w, i) => <p key={i}>&#9888; {w}</p>)}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Patient</label>
                <select required value={patientId} onChange={(e) => setPatientId(e.target.value)} className="w-full border rounded-md px-2 py-2 text-sm">
                  <option value="">Select patient...</option>
                  {patients.map((p: any) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.patientCode})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Doctor</label>
                <select required value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="w-full border rounded-md px-2 py-2 text-sm">
                  <option value="">Select doctor...</option>
                  {employees.map((d: any) => <option key={d.id} value={d.id}>{d.firstName} {d.lastName}</option>)}
                </select>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600">Medications</label>
                <div className="flex gap-3">
                  <button type="button" onClick={checkInteractions} className="text-xs text-amber-700 hover:underline">Check Interactions</button>
                  <button type="button" onClick={() => setItems([...items, { medicineName: '', dosage: '500mg', frequency: 'BID', duration: '5 days', quantity: 10, route: 'ORAL' }])} className="text-xs text-blue-600 hover:underline">+ Add Med</button>
                </div>
              </div>
              {items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5">
                  <input list="med-options" required placeholder="Medicine" value={it.medicineName} onChange={(e) => { const n = [...items]; n[idx] = { ...it, medicineName: e.target.value }; setItems(n); }} className="col-span-4 border rounded px-2 py-1.5 text-xs" />
                  <input required placeholder="Dose" value={it.dosage} onChange={(e) => { const n = [...items]; n[idx] = { ...it, dosage: e.target.value }; setItems(n); }} className="col-span-2 border rounded px-2 py-1.5 text-xs" />
                  <input required placeholder="Freq" value={it.frequency} onChange={(e) => { const n = [...items]; n[idx] = { ...it, frequency: e.target.value }; setItems(n); }} className="col-span-2 border rounded px-2 py-1.5 text-xs" />
                  <input required placeholder="Duration" value={it.duration} onChange={(e) => { const n = [...items]; n[idx] = { ...it, duration: e.target.value }; setItems(n); }} className="col-span-2 border rounded px-2 py-1.5 text-xs" />
                  <input type="number" min={1} value={it.quantity} onChange={(e) => { const n = [...items]; n[idx] = { ...it, quantity: Number(e.target.value) }; setItems(n); }} className="col-span-2 border rounded px-2 py-1.5 text-xs" />
                </div>
              ))}
              <datalist id="med-options">
                {medicines.map((m: any) => <option key={m.id} value={m.name} />)}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Notes (optional)</label>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={createMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Save Rx</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
