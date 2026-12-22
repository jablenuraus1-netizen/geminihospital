import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';

export function PortalPage() {
  const { data: patient, isLoading } = useQuery<any>({
    queryKey: ['portal-preview'],
    queryFn: () => apiFetch('/system/portal'),
  });

  if (isLoading) return <Card className="p-6 text-sm text-slate-500">Loading patient portal...</Card>;
  if (!patient) return <Card className="p-6 text-sm text-slate-400">No patient record found for portal preview.</Card>;

  return (
    <div className="space-y-4">
      <Card className="p-5 bg-gradient-to-r from-blue-600 to-blue-700 text-white">
        <p className="text-xs uppercase opacity-80">Patient Portal Preview</p>
        <h1 className="text-2xl font-bold mt-1">{patient.firstName} {patient.lastName}</h1>
        <p className="text-sm opacity-90 mt-0.5">{patient.patientCode} &middot; {patient.gender} &middot; Blood: {patient.bloodGroup ?? 'N/A'} &middot; {patient.phone}</p>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-4 space-y-2">
          <h2 className="font-semibold text-slate-900">Appointments ({patient.appointments?.length ?? 0})</h2>
          {(patient.appointments ?? []).map((a: any) => (
            <div key={a.id} className="p-2.5 bg-slate-50 rounded text-xs flex justify-between items-center">
              <span>{new Date(a.scheduledAt).toLocaleDateString()} — Dr. {a.doctor?.firstName} {a.doctor?.lastName}</span>
              <Badge tone={a.status === 'COMPLETED' ? 'emerald' : 'amber'}>{a.status}</Badge>
            </div>
          ))}
        </Card>

        <Card className="p-4 space-y-2">
          <h2 className="font-semibold text-slate-900">Prescriptions ({patient.prescriptions?.length ?? 0})</h2>
          {(patient.prescriptions ?? []).map((rx: any) => (
            <div key={rx.id} className="p-2.5 bg-slate-50 rounded text-xs flex justify-between items-center">
              <span>{(rx.items ?? []).map((i: any) => i.medicineName).join(', ') || 'Prescription'}</span>
              <Badge tone="blue">{rx.status}</Badge>
            </div>
          ))}
        </Card>

        <Card className="p-4 space-y-2">
          <h2 className="font-semibold text-slate-900">Lab Orders ({patient.labOrders?.length ?? 0})</h2>
          {(patient.labOrders ?? []).map((l: any) => (
            <div key={l.id} className="p-2.5 bg-slate-50 rounded text-xs flex justify-between items-center">
              <span className="font-mono">{l.orderCode}</span>
              <Badge tone={l.status === 'COMPLETED' ? 'emerald' : 'amber'}>{l.status}</Badge>
            </div>
          ))}
        </Card>

        <Card className="p-4 space-y-2">
          <h2 className="font-semibold text-slate-900">Invoices ({patient.invoices?.length ?? 0})</h2>
          {(patient.invoices ?? []).map((inv: any) => (
            <div key={inv.id} className="p-2.5 bg-slate-50 rounded text-xs flex justify-between items-center">
              <span className="font-mono">{inv.invoiceCode} — ${Number(inv.totalAmount).toFixed(2)}</span>
              <Badge tone={inv.status === 'PAID' ? 'emerald' : 'amber'}>{inv.status}</Badge>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
