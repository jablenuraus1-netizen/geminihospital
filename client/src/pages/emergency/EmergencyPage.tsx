import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

export function EmergencyPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ patientName: '', triageLevel: 'YELLOW', chiefComplaint: '' });

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ['emergency'],
    queryFn: () => apiFetch('/emergency'),
  });

  const createMut = useMutation({
    mutationFn: () => apiFetch('/emergency', { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['emergency'] }); setOpen(false); setForm({ patientName: '', triageLevel: 'YELLOW', chiefComplaint: '' }); },
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/emergency/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['emergency'] }),
  });

  const triageTone = (t: string): 'rose' | 'amber' | 'emerald' | 'blue' =>
    t === 'RED' ? 'rose' : t === 'YELLOW' ? 'amber' : t === 'GREEN' ? 'emerald' : 'blue';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Emergency Board (ER)</h1>
          <p className="text-sm text-slate-500">Live triage intake and ER case status tracking.</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium">+ New ER Case</button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card className="p-4"><p className="text-xs uppercase text-slate-500">Critical (RED)</p><p className="text-2xl font-bold text-rose-700 mt-1">{items.filter((i: any) => i.triageLevel === 'RED').length}</p></Card>
        <Card className="p-4"><p className="text-xs uppercase text-slate-500">Urgent (YELLOW)</p><p className="text-2xl font-bold text-amber-700 mt-1">{items.filter((i: any) => i.triageLevel === 'YELLOW').length}</p></Card>
        <Card className="p-4"><p className="text-xs uppercase text-slate-500">Stable (GREEN)</p><p className="text-2xl font-bold text-emerald-700 mt-1">{items.filter((i: any) => i.triageLevel === 'GREEN').length}</p></Card>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading ER cases...</p> : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Patient</th>
                <th className="px-3 py-2">Triage</th>
                <th className="px-3 py-2">Chief Complaint</th>
                <th className="px-3 py-2">Arrived</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Update</th>
              </tr>
            </thead>
            <tbody>
              {items.map((c: any) => (
                <tr key={c.id} className="border-b border-slate-100">
                  <td className="px-3 py-2 font-medium">{c.patientName}</td>
                  <td className="px-3 py-2"><Badge tone={triageTone(c.triageLevel)}>{c.triageLevel}</Badge></td>
                  <td className="px-3 py-2 text-xs">{c.chiefComplaint}</td>
                  <td className="px-3 py-2 text-xs">{new Date(c.arrivedAt).toLocaleString()}</td>
                  <td className="px-3 py-2"><Badge tone={c.status === 'DISCHARGED' ? 'emerald' : 'amber'}>{c.status}</Badge></td>
                  <td className="px-3 py-2">
                    <select value={c.status} onChange={(e) => statusMut.mutate({ id: c.id, status: e.target.value })} className="text-xs border rounded px-2 py-1">
                      <option value="WAITING">WAITING</option>
                      <option value="IN_TREATMENT">IN_TREATMENT</option>
                      <option value="ADMITTED">ADMITTED</option>
                      <option value="DISCHARGED">DISCHARGED</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title="New Emergency Case" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Patient Name</label><input required value={form.patientName} onChange={(e) => setForm({ ...form, patientName: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" /></div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Triage Level</label>
              <select value={form.triageLevel} onChange={(e) => setForm({ ...form, triageLevel: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="RED">RED (Critical)</option>
                <option value="YELLOW">YELLOW (Urgent)</option>
                <option value="GREEN">GREEN (Non-Urgent)</option>
              </select>
            </div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Chief Complaint</label><textarea required rows={3} value={form.chiefComplaint} onChange={(e) => setForm({ ...form, chiefComplaint: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" /></div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={createMut.isPending} className="px-4 py-2 text-sm rounded-md bg-rose-600 text-white">Register Case</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
