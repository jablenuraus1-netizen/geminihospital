import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

export function InsurancePage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ invoiceId: '', providerId: '', claimedAmount: '' });

  const { data: claims = [], isLoading } = useQuery<any[]>({
    queryKey: ['insurance-claims'],
    queryFn: () => apiFetch('/insurance/claims'),
  });
  const { data: providers = [] } = useQuery<any[]>({
    queryKey: ['insurance-providers'],
    queryFn: () => apiFetch('/insurance/providers'),
  });
  const { data: invoices = [] } = useQuery<any[]>({
    queryKey: ['invoices'],
    queryFn: () => apiFetch('/billing/invoices'),
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiFetch('/insurance/claims', {
        method: 'POST',
        body: JSON.stringify({
          invoiceId: form.invoiceId,
          providerId: form.providerId,
          claimedAmount: Number(form.claimedAmount),
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['insurance-claims'] });
      setOpen(false);
      setForm({ invoiceId: '', providerId: '', claimedAmount: '' });
    },
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status, approvedAmount }: { id: string; status: string; approvedAmount?: number }) =>
      apiFetch(`/insurance/claims/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, ...(approvedAmount !== undefined ? { approvedAmount } : {}) }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['insurance-claims'] }),
  });

  const tone = (s: string): 'emerald' | 'amber' | 'rose' | 'blue' =>
    s === 'APPROVED' || s === 'PAID' ? 'emerald' : s === 'REJECTED' || s === 'DENIED' ? 'rose' : s === 'SUBMITTED' ? 'blue' : 'amber';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Insurance Claims</h1>
          <p className="text-sm text-slate-500">Submit payer claims and update approval decisions.</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
          + Submit Claim
        </button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading claims...</p> : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Claim #</th>
                <th className="px-3 py-2">Patient</th>
                <th className="px-3 py-2">Provider</th>
                <th className="px-3 py-2">Claimed</th>
                <th className="px-3 py-2">Approved</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {claims.map((c: any) => (
                <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono">{c.claimNumber}</td>
                  <td className="px-3 py-2">{c.invoice?.patient ? `${c.invoice.patient.firstName} ${c.invoice.patient.lastName}` : '—'}</td>
                  <td className="px-3 py-2">{c.provider?.name ?? c.providerId}</td>
                  <td className="px-3 py-2">${Number(c.claimedAmount).toFixed(2)}</td>
                  <td className="px-3 py-2">{c.approvedAmount != null ? `$${Number(c.approvedAmount).toFixed(2)}` : '—'}</td>
                  <td className="px-3 py-2"><Badge tone={tone(c.status)}>{c.status}</Badge></td>
                  <td className="px-3 py-2 flex gap-1">
                    {c.status !== 'APPROVED' && (
                      <button type="button" onClick={() => statusMut.mutate({ id: c.id, status: 'APPROVED', approvedAmount: Number(c.claimedAmount) })} className="px-2 py-1 text-xs rounded border border-emerald-300 text-emerald-700 hover:bg-emerald-50">Approve</button>
                    )}
                    {c.status !== 'REJECTED' && (
                      <button type="button" onClick={() => statusMut.mutate({ id: c.id, status: 'REJECTED' })} className="px-2 py-1 text-xs rounded border border-rose-300 text-rose-700 hover:bg-rose-50">Reject</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title="Submit Insurance Claim" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Invoice</label>
              <select required value={form.invoiceId} onChange={(e) => {
                const inv = invoices.find((i: any) => i.id === e.target.value);
                setForm({ ...form, invoiceId: e.target.value, claimedAmount: inv ? String(inv.totalAmount) : form.claimedAmount });
              }} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select invoice...</option>
                {invoices.map((i: any) => <option key={i.id} value={i.id}>{i.invoiceCode} — ${Number(i.totalAmount).toFixed(2)}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Provider</label>
              <select required value={form.providerId} onChange={(e) => setForm({ ...form, providerId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select provider...</option>
                {providers.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Claimed Amount ($)</label>
              <input required type="number" step="0.01" min={1} value={form.claimedAmount} onChange={(e) => setForm({ ...form, claimedAmount: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={createMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Submit</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
