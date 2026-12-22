import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal, downloadAuthFile } from '../../components/ui/QuickModal';

export function BillingPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [patientId, setPatientId] = useState('');
  const [discount, setDiscount] = useState(0);
  const [lines, setLines] = useState([{ description: '', category: 'CONSULTATION', quantity: 1, unitPrice: 100 }]);

  const { data: invoices = [], isLoading } = useQuery<any[]>({
    queryKey: ['invoices'],
    queryFn: () => apiFetch('/billing/invoices'),
  });
  const { data: patients = [] } = useQuery<any[]>({
    queryKey: ['patients-min'],
    queryFn: async () => {
      const r = await apiFetch<any>('/patients');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });

  const subtotal = lines.reduce((s, it) => s + Number(it.quantity) * Number(it.unitPrice), 0);
  const tax = Math.round(subtotal * 0.05 * 100) / 100;
  const total = Math.max(0, subtotal + tax - Number(discount));

  const createMut = useMutation({
    mutationFn: () =>
      apiFetch('/billing/invoices', {
        method: 'POST',
        body: JSON.stringify({ patientId, discount: Number(discount), items: lines }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
      setOpen(false);
      setPatientId('');
      setDiscount(0);
      setLines([{ description: '', category: 'CONSULTATION', quantity: 1, unitPrice: 100 }]);
    },
  });

  const tone = (s: string): 'emerald' | 'amber' | 'rose' | 'neutral' =>
    s === 'PAID' ? 'emerald' : s === 'PARTIAL' ? 'amber' : 'rose';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Billing &amp; Invoices</h1>
          <p className="text-sm text-slate-500">Create itemized invoices, download PDFs, and export CSVs.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => downloadAuthFile('/api/billing/export/csv', 'invoices-export.csv')}
            className="px-3 py-2 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-sm"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            + Create Invoice
          </button>
        </div>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? (
          <p className="text-sm text-slate-500">Loading invoices...</p>
        ) : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Patient</th>
                <th className="px-3 py-2">Total</th>
                <th className="px-3 py-2">Paid</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">PDF</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv: any) => (
                <tr key={inv.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono">{inv.invoiceCode}</td>
                  <td className="px-3 py-2">{inv.patient ? `${inv.patient.firstName} ${inv.patient.lastName}` : inv.patientId}</td>
                  <td className="px-3 py-2">${Number(inv.totalAmount).toFixed(2)}</td>
                  <td className="px-3 py-2">${Number(inv.paidAmount).toFixed(2)}</td>
                  <td className="px-3 py-2"><Badge tone={tone(inv.status)}>{inv.status}</Badge></td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => downloadAuthFile(`/api/billing/invoices/${inv.id}/pdf`, `invoice-${inv.invoiceCode}.pdf`)}
                      className="text-xs text-blue-600 hover:underline"
                    >
                      Download PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title="Create Invoice" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Patient</label>
              <select required value={patientId} onChange={(e) => setPatientId(e.target.value)} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select patient...</option>
                {patients.map((p: any) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.patientCode})</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600">Line Items</label>
                <button type="button" onClick={() => setLines([...lines, { description: '', category: 'PROCEDURE', quantity: 1, unitPrice: 50 }])} className="text-xs text-blue-600 hover:underline">+ Add item</button>
              </div>
              {lines.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2">
                  <input required placeholder="Description" value={it.description} onChange={(e) => { const n = [...lines]; n[idx] = { ...it, description: e.target.value }; setLines(n); }} className="col-span-5 border rounded px-2 py-1.5 text-xs" />
                  <select value={it.category} onChange={(e) => { const n = [...lines]; n[idx] = { ...it, category: e.target.value }; setLines(n); }} className="col-span-3 border rounded px-1 py-1.5 text-xs">
                    <option value="CONSULTATION">Consult</option>
                    <option value="LAB">Lab</option>
                    <option value="RADIOLOGY">Radiology</option>
                    <option value="PHARMACY">Pharmacy</option>
                    <option value="PROCEDURE">Procedure</option>
                  </select>
                  <input type="number" min={1} value={it.quantity} onChange={(e) => { const n = [...lines]; n[idx] = { ...it, quantity: Number(e.target.value) }; setLines(n); }} className="col-span-2 border rounded px-2 py-1.5 text-xs" />
                  <input type="number" min={0} step="0.01" value={it.unitPrice} onChange={(e) => { const n = [...lines]; n[idx] = { ...it, unitPrice: Number(e.target.value) }; setLines(n); }} className="col-span-2 border rounded px-2 py-1.5 text-xs" />
                </div>
              ))}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Discount ($)</label>
              <input type="number" min={0} step="0.01" value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="bg-slate-50 rounded p-3 text-xs space-y-1">
              <div className="flex justify-between"><span>Subtotal</span><span>${subtotal.toFixed(2)}</span></div>
              <div className="flex justify-between"><span>Tax (5%)</span><span>${tax.toFixed(2)}</span></div>
              <div className="flex justify-between font-bold text-sm"><span>Total</span><span>${total.toFixed(2)}</span></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={createMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50">
                {createMut.isPending ? 'Creating...' : 'Create Invoice'}
              </button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
