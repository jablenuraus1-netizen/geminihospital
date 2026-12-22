import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

export function SuppliersPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'suppliers' | 'pos'>('suppliers');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', contactName: '', phone: '', email: '', address: '' });

  const { data: suppliers = [], isLoading } = useQuery<any[]>({
    queryKey: ['suppliers'],
    queryFn: () => apiFetch('/suppliers'),
  });
  const { data: pos = [] } = useQuery<any[]>({
    queryKey: ['purchase-orders'],
    queryFn: () => apiFetch('/suppliers/pos'),
  });

  const createMut = useMutation({
    mutationFn: () => apiFetch('/suppliers', { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['suppliers'] });
      setOpen(false);
      setForm({ name: '', contactName: '', phone: '', email: '', address: '' });
    },
  });

  const receiveMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/suppliers/pos/${id}/receive`, { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['purchase-orders'] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Suppliers &amp; Purchase Orders</h1>
          <p className="text-sm text-slate-500">Manage vendors and mark incoming purchase orders as received.</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
          + Add Supplier
        </button>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={() => setTab('suppliers')} className={`px-3 py-1.5 text-sm rounded-md font-medium ${tab === 'suppliers' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200'}`}>Suppliers ({suppliers.length})</button>
        <button type="button" onClick={() => setTab('pos')} className={`px-3 py-1.5 text-sm rounded-md font-medium ${tab === 'pos' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200'}`}>Purchase Orders ({pos.length})</button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading suppliers...</p> : tab === 'suppliers' ? (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Contact</th>
                <th className="px-3 py-2">Phone</th>
                <th className="px-3 py-2">Email</th>
                <th className="px-3 py-2">Address</th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s: any) => (
                <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 font-medium">{s.name}</td>
                  <td className="px-3 py-2">{s.contactName ?? '—'}</td>
                  <td className="px-3 py-2">{s.phone ?? '—'}</td>
                  <td className="px-3 py-2 text-xs">{s.email ?? '—'}</td>
                  <td className="px-3 py-2 text-xs">{s.address ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">PO #</th>
                <th className="px-3 py-2">Supplier</th>
                <th className="px-3 py-2">Ordered</th>
                <th className="px-3 py-2">Items</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {pos.map((po: any) => (
                <tr key={po.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono">{po.poNumber ?? po.id.slice(-6)}</td>
                  <td className="px-3 py-2">{po.supplier?.name ?? '—'}</td>
                  <td className="px-3 py-2 text-xs">{new Date(po.orderedAt).toLocaleDateString()}</td>
                  <td className="px-3 py-2 text-xs">{(po.items ?? []).length}</td>
                  <td className="px-3 py-2"><Badge tone={po.status === 'RECEIVED' ? 'emerald' : 'amber'}>{po.status}</Badge></td>
                  <td className="px-3 py-2">
                    {po.status !== 'RECEIVED' && (
                      <button type="button" onClick={() => receiveMut.mutate(po.id)} className="px-2 py-1 text-xs rounded border border-emerald-300 text-emerald-700 hover:bg-emerald-50">
                        Mark Received
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title="Add Supplier" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Supplier Name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Contact Name</label>
                <input value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Address</label>
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={createMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Save Supplier</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
