import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

export function AmbulancesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ plateNumber: '', vehicleType: 'ALS', driverName: '' });

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ['ambulances'],
    queryFn: () => apiFetch('/ambulances'),
  });

  const createMut = useMutation({
    mutationFn: () => apiFetch('/ambulances', { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['ambulances'] }); setOpen(false); setForm({ plateNumber: '', vehicleType: 'ALS', driverName: '' }); },
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/ambulances/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ambulances'] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ambulances</h1>
          <p className="text-sm text-slate-500">Manage emergency fleet vehicles and live dispatch status.</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-medium">+ Add Ambulance</button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading ambulances...</p> : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Plate #</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Driver</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Update</th>
              </tr>
            </thead>
            <tbody>
              {items.map((a: any) => (
                <tr key={a.id} className="border-b border-slate-100">
                  <td className="px-3 py-2 font-mono font-medium">{a.plateNumber}</td>
                  <td className="px-3 py-2"><Badge tone="blue">{a.vehicleType}</Badge></td>
                  <td className="px-3 py-2">{a.driverName ?? '—'}</td>
                  <td className="px-3 py-2"><Badge tone={a.status === 'AVAILABLE' ? 'emerald' : a.status === 'DISPATCHED' ? 'amber' : 'rose'}>{a.status}</Badge></td>
                  <td className="px-3 py-2">
                    <select value={a.status} onChange={(e) => statusMut.mutate({ id: a.id, status: e.target.value })} className="text-xs border rounded px-2 py-1">
                      <option value="AVAILABLE">AVAILABLE</option>
                      <option value="DISPATCHED">DISPATCHED</option>
                      <option value="MAINTENANCE">MAINTENANCE</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title="Add Ambulance" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Plate Number</label><input required value={form.plateNumber} onChange={(e) => setForm({ ...form, plateNumber: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" placeholder="DHK-AMB-101" /></div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Vehicle Type</label>
              <select value={form.vehicleType} onChange={(e) => setForm({ ...form, vehicleType: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="ALS">ALS (Advanced Life Support)</option>
                <option value="BLS">BLS (Basic Life Support)</option>
                <option value="ICU">ICU Mobile</option>
              </select>
            </div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Driver Name</label><input value={form.driverName} onChange={(e) => setForm({ ...form, driverName: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" /></div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={createMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Save</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
