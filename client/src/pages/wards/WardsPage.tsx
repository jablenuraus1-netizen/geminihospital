import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

export function WardsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', wardType: 'GENERAL', floor: '1st', capacity: 10, dailyRate: 150 });

  const { data: wards = [], isLoading } = useQuery<any[]>({
    queryKey: ['wards'],
    queryFn: () => apiFetch('/wards'),
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiFetch('/wards', {
        method: 'POST',
        body: JSON.stringify({ ...form, capacity: Number(form.capacity), dailyRate: Number(form.dailyRate) }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wards'] });
      setOpen(false);
      setForm({ name: '', wardType: 'GENERAL', floor: '1st', capacity: 10, dailyRate: 150 });
    },
  });

  const bedMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/wards/beds/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wards'] }),
  });

  const bedTone = (s: string): 'emerald' | 'amber' | 'rose' | 'blue' | 'neutral' =>
    s === 'AVAILABLE' ? 'emerald' : s === 'OCCUPIED' ? 'rose' : s === 'CLEANING' ? 'amber' : s === 'RESERVED' ? 'blue' : 'neutral';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Wards &amp; Beds</h1>
          <p className="text-sm text-slate-500">Add hospital wards and update real-time bed statuses.</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
          + Add Ward
        </button>
      </div>

      {isLoading ? <Card className="p-6 text-sm text-slate-500">Loading wards...</Card> : (
        <div className="space-y-4">
          {wards.map((w: any) => (
            <Card key={w.id} className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{w.name}</h2>
                  <p className="text-xs text-slate-500">{w.wardType} &middot; Floor {w.floor} &middot; ${Number(w.dailyRate).toFixed(2)}/day</p>
                </div>
                <Badge tone="blue">{(w.beds ?? []).length} Beds</Badge>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {(w.beds ?? []).map((b: any) => (
                  <div key={b.id} className="border border-slate-200 rounded-md p-2.5 space-y-1.5 bg-slate-50">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold">{b.bedNumber}</span>
                      <Badge tone={bedTone(b.status)}>{b.status}</Badge>
                    </div>
                    <select
                      value={b.status}
                      onChange={(e) => bedMut.mutate({ id: b.id, status: e.target.value })}
                      className="w-full text-xs border rounded px-1.5 py-1 bg-white"
                    >
                      <option value="AVAILABLE">AVAILABLE</option>
                      <option value="OCCUPIED">OCCUPIED</option>
                      <option value="CLEANING">CLEANING</option>
                      <option value="MAINTENANCE">MAINTENANCE</option>
                      <option value="RESERVED">RESERVED</option>
                    </select>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {open && (
        <QuickModal title="Add Ward" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Ward Name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Type</label>
                <select value={form.wardType} onChange={(e) => setForm({ ...form, wardType: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                  <option value="GENERAL">GENERAL</option>
                  <option value="ICU">ICU</option>
                  <option value="PRIVATE">PRIVATE</option>
                  <option value="MATERNITY">MATERNITY</option>
                  <option value="PEDIATRIC">PEDIATRIC</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Floor</label>
                <input value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Capacity</label>
                <input type="number" min={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Daily Rate ($)</label>
                <input type="number" min={0} value={form.dailyRate} onChange={(e) => setForm({ ...form, dailyRate: Number(e.target.value) })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={createMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Create Ward</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
