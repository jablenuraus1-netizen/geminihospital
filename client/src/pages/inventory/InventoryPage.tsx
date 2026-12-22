import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

export function InventoryPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ medicineId: '', quantity: 0, notes: '' });

  const { data: lowStock = [], isLoading } = useQuery<any[]>({
    queryKey: ['low-stock'],
    queryFn: () => apiFetch('/inventory/low-stock'),
  });
  const { data: medicines = [] } = useQuery<any[]>({
    queryKey: ['pharmacy-medicines'],
    queryFn: () => apiFetch('/pharmacy/medicines'),
  });

  const adjustMut = useMutation({
    mutationFn: () =>
      apiFetch('/inventory/adjust', {
        method: 'POST',
        body: JSON.stringify({ ...form, quantity: Number(form.quantity) }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['low-stock'] });
      qc.invalidateQueries({ queryKey: ['pharmacy-movements'] });
      setOpen(false);
      setForm({ medicineId: '', quantity: 0, notes: '' });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Inventory &amp; Low-Stock Alerts</h1>
          <p className="text-sm text-slate-500">Monitor items below reorder thresholds and log manual stock adjustments.</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
          + Adjust Stock
        </button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading inventory alerts...</p> : lowStock.length === 0 ? (
          <p className="text-sm text-emerald-700 py-6 text-center">All medicines are above reorder level.</p>
        ) : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Medicine</th>
                <th className="px-3 py-2">On Hand</th>
                <th className="px-3 py-2">Reorder Level</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {lowStock.map((m: any) => (
                <tr key={m.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono text-xs">{m.code}</td>
                  <td className="px-3 py-2 font-medium">{m.name}</td>
                  <td className="px-3 py-2 font-bold">{m.totalQty}</td>
                  <td className="px-3 py-2">{m.reorderLevel}</td>
                  <td className="px-3 py-2"><Badge tone={m.totalQty === 0 ? 'rose' : 'amber'}>{m.totalQty === 0 ? 'OUT OF STOCK' : 'LOW STOCK'}</Badge></td>
                  <td className="px-3 py-2">
                    <button type="button" onClick={() => { setForm({ medicineId: m.id, quantity: 50, notes: 'Restock adjustment' }); setOpen(true); }} className="px-2 py-1 text-xs rounded border border-slate-300 hover:bg-slate-100">
                      Adjust
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title="Manual Stock Adjustment" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); adjustMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Medicine</label>
              <select required value={form.medicineId} onChange={(e) => setForm({ ...form, medicineId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select medicine...</option>
                {medicines.map((m: any) => <option key={m.id} value={m.id}>{m.name} ({m.code})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Quantity Change</label>
              <input required type="number" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Reason / Notes</label>
              <input required type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" placeholder="Physical count correction" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={adjustMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Save Adjustment</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
