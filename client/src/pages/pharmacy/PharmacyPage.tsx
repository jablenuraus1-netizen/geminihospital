import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

export function PharmacyPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'medicines' | 'movements'>('medicines');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ medicineId: '', batchNumber: '', quantity: 50, costPrice: 10, expiryDate: '' });

  const { data: medicines = [], isLoading } = useQuery<any[]>({
    queryKey: ['pharmacy-medicines'],
    queryFn: () => apiFetch('/pharmacy/medicines'),
  });
  const { data: movements = [] } = useQuery<any[]>({
    queryKey: ['pharmacy-movements'],
    queryFn: () => apiFetch('/pharmacy/movements'),
  });

  const batchMut = useMutation({
    mutationFn: () =>
      apiFetch('/pharmacy/batches', {
        method: 'POST',
        body: JSON.stringify({ ...form, quantity: Number(form.quantity), costPrice: Number(form.costPrice) }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pharmacy-medicines'] });
      qc.invalidateQueries({ queryKey: ['pharmacy-movements'] });
      qc.invalidateQueries({ queryKey: ['low-stock'] });
      setOpen(false);
      setForm({ medicineId: '', batchNumber: '', quantity: 50, costPrice: 10, expiryDate: '' });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pharmacy</h1>
          <p className="text-sm text-slate-500">Manage medicine catalog, receive batches, and track stock movements.</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
          + Receive Batch
        </button>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={() => setTab('medicines')} className={`px-3 py-1.5 text-sm rounded-md font-medium ${tab === 'medicines' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200'}`}>Medicines ({medicines.length})</button>
        <button type="button" onClick={() => setTab('movements')} className={`px-3 py-1.5 text-sm rounded-md font-medium ${tab === 'movements' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200'}`}>Stock Movements ({movements.length})</button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading pharmacy data...</p> : tab === 'medicines' ? (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Generic</th>
                <th className="px-3 py-2">Total Stock</th>
                <th className="px-3 py-2">Reorder</th>
                <th className="px-3 py-2">Batches</th>
              </tr>
            </thead>
            <tbody>
              {medicines.map((m: any) => {
                const total = (m.batches ?? []).reduce((s: number, b: any) => s + Number(b.quantity ?? 0), 0);
                const low = total <= Number(m.reorderLevel ?? 0);
                return (
                  <tr key={m.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono text-xs">{m.code}</td>
                    <td className="px-3 py-2 font-medium">{m.name}</td>
                    <td className="px-3 py-2 text-xs text-slate-500">{m.genericName}</td>
                    <td className="px-3 py-2"><Badge tone={low ? 'rose' : 'emerald'}>{total}</Badge></td>
                    <td className="px-3 py-2">{m.reorderLevel}</td>
                    <td className="px-3 py-2 text-xs">{(m.batches ?? []).length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Medicine</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Qty</th>
                <th className="px-3 py-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((mv: any) => (
                <tr key={mv.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 text-xs">{new Date(mv.createdAt).toLocaleString()}</td>
                  <td className="px-3 py-2">{mv.medicine?.name ?? mv.medicineId}</td>
                  <td className="px-3 py-2"><Badge tone={mv.type === 'IN' ? 'emerald' : mv.type === 'ADJUSTMENT' ? 'amber' : 'blue'}>{mv.type}</Badge></td>
                  <td className="px-3 py-2 font-mono">{mv.quantity}</td>
                  <td className="px-3 py-2 text-xs text-slate-600">{mv.notes ?? mv.reference ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title="Receive Medicine Batch" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); batchMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Medicine</label>
              <select required value={form.medicineId} onChange={(e) => setForm({ ...form, medicineId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select medicine...</option>
                {medicines.map((m: any) => <option key={m.id} value={m.id}>{m.name} ({m.code})</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Batch Number</label>
                <input required value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" placeholder="BTH-2026-01" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Expiry Date</label>
                <input required type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Quantity</label>
                <input required type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Cost Price ($)</label>
                <input required type="number" min={0} step="0.01" value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: Number(e.target.value) })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={batchMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Receive</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
