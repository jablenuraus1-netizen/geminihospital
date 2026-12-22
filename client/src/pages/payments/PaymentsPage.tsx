import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

export function PaymentsPage() {
  const qc = useQueryClient();
  const [payOpen, setPayOpen] = useState(false);
  const [refundTarget, setRefundTarget] = useState<any | null>(null);
  const [form, setForm] = useState({ invoiceId: '', amount: '', method: 'CASH', reference: '' });
  const [refForm, setRefForm] = useState({ amount: '', reason: '' });

  const { data: payments = [], isLoading } = useQuery<any[]>({
    queryKey: ['payments'],
    queryFn: () => apiFetch('/payments'),
  });
  const { data: invoices = [] } = useQuery<any[]>({
    queryKey: ['invoices'],
    queryFn: () => apiFetch('/billing/invoices'),
  });

  const payMut = useMutation({
    mutationFn: () =>
      apiFetch('/payments', {
        method: 'POST',
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['invoices'] });
      setPayOpen(false);
      setForm({ invoiceId: '', amount: '', method: 'CASH', reference: '' });
    },
  });

  const refMut = useMutation({
    mutationFn: () =>
      apiFetch(`/payments/${refundTarget.id}/refund`, {
        method: 'POST',
        body: JSON.stringify({ amount: Number(refForm.amount), reason: refForm.reason }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments'] });
      setRefundTarget(null);
      setRefForm({ amount: '', reason: '' });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Payments &amp; Refunds</h1>
          <p className="text-sm text-slate-500">Record invoice payments and process refunds.</p>
        </div>
        <button type="button" onClick={() => setPayOpen(true)} className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
          + Record Payment
        </button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading payments...</p> : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Patient</th>
                <th className="px-3 py-2">Invoice</th>
                <th className="px-3 py-2">Amount</th>
                <th className="px-3 py-2">Method</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p: any) => (
                <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono">{p.paymentCode}</td>
                  <td className="px-3 py-2">{p.patient ? `${p.patient.firstName} ${p.patient.lastName}` : p.patientId}</td>
                  <td className="px-3 py-2 font-mono">{p.invoice?.invoiceCode ?? '—'}</td>
                  <td className="px-3 py-2 font-medium">${Number(p.amount).toFixed(2)}</td>
                  <td className="px-3 py-2"><Badge tone="blue">{p.method}</Badge></td>
                  <td className="px-3 py-2">{new Date(p.paidAt).toLocaleDateString()}</td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => { setRefundTarget(p); setRefForm({ amount: String(p.amount), reason: '' }); }}
                      className="px-2 py-1 text-xs rounded border border-rose-300 text-rose-700 hover:bg-rose-50"
                    >
                      Refund
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {payOpen && (
        <QuickModal title="Record Payment" onClose={() => setPayOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); payMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Invoice</label>
              <select required value={form.invoiceId} onChange={(e) => {
                const inv = invoices.find((i: any) => i.id === e.target.value);
                const bal = inv ? Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)) : 0;
                setForm({ ...form, invoiceId: e.target.value, amount: bal > 0 ? String(bal.toFixed(2)) : '' });
              }} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select invoice...</option>
                {invoices.map((i: any) => <option key={i.id} value={i.id}>{i.invoiceCode} — Due ${(Number(i.totalAmount) - Number(i.paidAmount)).toFixed(2)}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Amount ($)</label>
              <input required type="number" step="0.01" min={0.01} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Method</label>
              <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="CASH">CASH</option>
                <option value="CARD">CARD</option>
                <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                <option value="MOBILE_MONEY">MOBILE_MONEY</option>
                <option value="INSURANCE">INSURANCE</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Reference (optional)</label>
              <input type="text" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={payMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Save Payment</button>
            </div>
          </form>
        </QuickModal>
      )}

      {refundTarget && (
        <QuickModal title={`Refund — ${refundTarget.paymentCode}`} onClose={() => setRefundTarget(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); refMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Refund Amount ($)</label>
              <input required type="number" step="0.01" min={0.01} max={Number(refundTarget.amount)} value={refForm.amount} onChange={(e) => setRefForm({ ...refForm, amount: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Reason</label>
              <input required type="text" value={refForm.reason} onChange={(e) => setRefForm({ ...refForm, reason: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" placeholder="Cancelled service, overpayment..." />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRefundTarget(null)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={refMut.isPending} className="px-4 py-2 text-sm rounded-md bg-rose-600 text-white">Issue Refund</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
