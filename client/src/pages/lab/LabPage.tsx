import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal, downloadAuthFile } from '../../components/ui/QuickModal';

export function LabPage() {
  const qc = useQueryClient();
  const [orderOpen, setOrderOpen] = useState(false);
  const [resultOrder, setResultOrder] = useState<any | null>(null);
  const [orderForm, setOrderForm] = useState({ patientId: '', priority: 'ROUTINE', testIds: [] as string[] });
  const [resForm, setResForm] = useState({ itemId: '', result: '', isAbnormal: false });

  const { data: orders = [], isLoading } = useQuery<any[]>({
    queryKey: ['lab-orders'],
    queryFn: () => apiFetch('/lab/orders'),
  });
  const { data: tests = [] } = useQuery<any[]>({
    queryKey: ['lab-tests'],
    queryFn: () => apiFetch('/lab/tests'),
  });
  const { data: patients = [] } = useQuery<any[]>({
    queryKey: ['patients-min'],
    queryFn: async () => {
      const r = await apiFetch<any>('/patients');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });

  const createMut = useMutation({
    mutationFn: () => apiFetch('/lab/orders', { method: 'POST', body: JSON.stringify(orderForm) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lab-orders'] });
      setOrderOpen(false);
      setOrderForm({ patientId: '', priority: 'ROUTINE', testIds: [] });
    },
  });

  const resultMut = useMutation({
    mutationFn: () =>
      apiFetch(`/lab/orders/${resultOrder.id}/result`, { method: 'PATCH', body: JSON.stringify(resForm) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lab-orders'] });
      setResultOrder(null);
      setResForm({ itemId: '', result: '', isAbnormal: false });
    },
  });

  const toggleTest = (id: string) => {
    setOrderForm((f) => ({
      ...f,
      testIds: f.testIds.includes(id) ? f.testIds.filter((x) => x !== id) : [...f.testIds, id],
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Laboratory (LIS)</h1>
          <p className="text-sm text-slate-500">Create lab orders, enter test results, and download reports.</p>
        </div>
        <button type="button" onClick={() => setOrderOpen(true)} className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
          + New Lab Order
        </button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading lab orders...</p> : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Order</th>
                <th className="px-3 py-2">Patient</th>
                <th className="px-3 py-2">Tests</th>
                <th className="px-3 py-2">Priority</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o: any) => (
                <tr key={o.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono">{o.orderCode}</td>
                  <td className="px-3 py-2">{o.patient ? `${o.patient.firstName} ${o.patient.lastName}` : o.patientId}</td>
                  <td className="px-3 py-2">{(o.items ?? []).map((it: any) => `${it.labTest?.name ?? 'Test'}${it.result ? `: ${it.result}` : ''}`).join(', ')}</td>
                  <td className="px-3 py-2"><Badge tone={o.priority === 'STAT' || o.priority === 'URGENT' ? 'rose' : 'blue'}>{o.priority}</Badge></td>
                  <td className="px-3 py-2"><Badge tone={o.status === 'COMPLETED' ? 'emerald' : 'amber'}>{o.status}</Badge></td>
                  <td className="px-3 py-2 flex gap-2">
                    {(o.items ?? []).length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setResultOrder(o);
                          setResForm({ itemId: o.items[0].id, result: o.items[0].result ?? '', isAbnormal: Boolean(o.items[0].isAbnormal) });
                        }}
                        className="px-2 py-1 text-xs rounded border border-slate-300 hover:bg-slate-100"
                      >
                        Enter Result
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => downloadAuthFile(`/api/lab/orders/${o.id}/pdf`, `lab-${o.orderCode}.pdf`)}
                      className="text-xs text-blue-600 hover:underline"
                    >
                      PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {orderOpen && (
        <QuickModal title="New Lab Order" onClose={() => setOrderOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Patient</label>
              <select required value={orderForm.patientId} onChange={(e) => setOrderForm({ ...orderForm, patientId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select patient...</option>
                {patients.map((p: any) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.patientCode})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Priority</label>
              <select value={orderForm.priority} onChange={(e) => setOrderForm({ ...orderForm, priority: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="ROUTINE">ROUTINE</option>
                <option value="URGENT">URGENT</option>
                <option value="STAT">STAT</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Select Tests</label>
              <div className="space-y-1 max-h-40 overflow-y-auto border rounded-md p-2">
                {tests.map((t: any) => (
                  <label key={t.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={orderForm.testIds.includes(t.id)} onChange={() => toggleTest(t.id)} />
                    <span>{t.name}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOrderOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={createMut.isPending || orderForm.testIds.length === 0} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white disabled:opacity-50">Create Order</button>
            </div>
          </form>
        </QuickModal>
      )}

      {resultOrder && (
        <QuickModal title={`Enter Result — ${resultOrder.orderCode}`} onClose={() => setResultOrder(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); resultMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Test Item</label>
              <select value={resForm.itemId} onChange={(e) => setResForm({ ...resForm, itemId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                {(resultOrder.items ?? []).map((it: any) => <option key={it.id} value={it.id}>{it.labTest?.name ?? it.id}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Result Value</label>
              <input required type="text" value={resForm.result} onChange={(e) => setResForm({ ...resForm, result: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" placeholder="e.g. 13.8 g/dL" />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={resForm.isAbnormal} onChange={(e) => setResForm({ ...resForm, isAbnormal: e.target.checked })} />
              <span>Flag as Abnormal</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setResultOrder(null)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={resultMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Save Result</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
