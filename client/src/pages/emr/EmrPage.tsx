import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal, downloadAuthFile } from '../../components/ui/QuickModal';

type Tab = 'overview' | 'notes' | 'vitals' | 'appointments' | 'prescriptions' | 'billing';

export function EmrPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [searchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string>(searchParams.get('patientId') || '');
  const [tab, setTab] = useState<Tab>('overview');
  const [noteOpen, setNoteOpen] = useState(false);
  const [err, setErr] = useState('');
  const [noteForm, setNoteForm] = useState({
    doctorId: '',
    icd10Code: 'I10',
    icd10Label: 'Essential (primary) hypertension',
    subjective: '',
    objective: '',
    assessment: '',
    plan: '',
    followUpDate: '',
  });

  const { data: patientsRes, isLoading: loadingPatients } = useQuery<any>({
    queryKey: ['emr-patients'],
    queryFn: () => apiFetch('/patients?limit=100'),
  });
  const patients: any[] = useMemo(
    () => (Array.isArray(patientsRes) ? patientsRes : patientsRes?.items ?? []),
    [patientsRes]
  );

  const filteredPatients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter((p) =>
      `${p.firstName} ${p.lastName} ${p.patientCode} ${p.phone ?? ''}`.toLowerCase().includes(q)
    );
  }, [patients, search]);

  const activePatientId = selectedId || patients[0]?.id || '';

  const { data: history, isLoading: loadingHistory } = useQuery<any>({
    queryKey: ['patient-history', activePatientId],
    queryFn: () => apiFetch(`/patients/${activePatientId}`),
    enabled: Boolean(activePatientId),
  });

  const { data: employees = [] } = useQuery<any[]>({
    queryKey: ['employees-min'],
    queryFn: async () => {
      const r = await apiFetch<any>('/employees?limit=100');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });

  const { data: icdList = [] } = useQuery<any[]>({
    queryKey: ['icd10-list'],
    queryFn: () => apiFetch('/emr/icd10?q='),
  });

  const createNoteMut = useMutation({
    mutationFn: () =>
      apiFetch('/emr', {
        method: 'POST',
        body: JSON.stringify({
          patientId: activePatientId,
          doctorId: noteForm.doctorId,
          icd10Code: noteForm.icd10Code,
          icd10Label: noteForm.icd10Label,
          subjective: noteForm.subjective,
          objective: noteForm.objective,
          assessment: noteForm.assessment,
          plan: noteForm.plan,
          ...(noteForm.followUpDate ? { followUpDate: noteForm.followUpDate } : {}),
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patient-history', activePatientId] });
      setNoteOpen(false);
      setErr('');
      setNoteForm({
        doctorId: employees[0]?.id ?? '',
        icd10Code: 'I10',
        icd10Label: 'Essential (primary) hypertension',
        subjective: '',
        objective: '',
        assessment: '',
        plan: '',
        followUpDate: '',
      });
      setTab('notes');
    },
    onError: (e: any) => setErr(e?.message || 'Failed to save clinical note'),
  });

  const tabs: Array<[Tab, string]> = [
    ['overview', 'Overview'],
    ['notes', `SOAP Notes (${history?.medicalRecords?.length ?? 0})`],
    ['vitals', `Vitals (${history?.vitals?.length ?? 0})`],
    ['appointments', `Appointments (${history?.appointments?.length ?? 0})`],
    ['prescriptions', `Prescriptions (${history?.prescriptions?.length ?? 0})`],
    ['billing', `Invoices (${history?.invoices?.length ?? 0})`],
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patient History &amp; EMR</h1>
          <p className="text-sm text-slate-500">View complete longitudinal history, allergies, vitals, prescriptions, and SOAP notes.</p>
        </div>
        {history && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => downloadAuthFile(`/api/patients/${history.id}/id-card`, `id-card-${history.patientCode}.pdf`)}
              className="px-3 py-2 text-sm rounded-md border border-slate-300 bg-white hover:bg-slate-50"
            >
              Patient ID PDF
            </button>
            <button
              type="button"
              onClick={() => {
                setErr('');
                setNoteForm((f) => ({ ...f, doctorId: f.doctorId || employees[0]?.id || '' }));
                setNoteOpen(true);
              }}
              className="px-4 py-2 text-sm rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium"
            >
              + New SOAP Note
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-3 p-3 space-y-2 max-h-[75vh] overflow-y-auto">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient..."
            className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm"
          />
          {loadingPatients ? (
            <p className="text-xs text-slate-400 p-2">Loading patients...</p>
          ) : (
            <div className="space-y-1">
              {filteredPatients.map((p) => {
                const active = p.id === activePatientId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className={`w-full text-left px-3 py-2 rounded-md text-sm transition ${
                      active ? 'bg-blue-50 border border-blue-200 text-blue-900' : 'hover:bg-slate-50 border border-transparent'
                    }`}
                  >
                    <p className="font-medium truncate">{p.firstName} {p.lastName}</p>
                    <p className="text-xs text-slate-500 font-mono">{p.patientCode}</p>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        <div className="lg:col-span-9 space-y-4">
          {loadingHistory || !history ? (
            <Card className="p-6 text-sm text-slate-500">Select a patient to view full medical history.</Card>
          ) : (
            <>
              <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">{history.firstName} {history.lastName}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {history.patientCode} &middot; {history.gender} &middot; Blood: {history.bloodGroup ?? 'N/A'} &middot; {history.phone}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(history.allergies ?? []).length > 0 ? (
                    history.allergies.map((a: any) => (
                      <Badge key={a.id} tone="rose">Allergy: {a.substance ?? a.allergen ?? a.name}</Badge>
                    ))
                  ) : (
                    <Badge tone="emerald">No Known Allergies</Badge>
                  )}
                </div>
              </Card>

              <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
                {tabs.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTab(key)}
                    className={`px-3 py-1.5 text-sm rounded-md font-medium ${
                      tab === key ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {tab === 'overview' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Card className="p-4 space-y-1.5 text-sm">
                    <h3 className="font-semibold text-slate-800 mb-2">Demographics</h3>
                    <p><span className="text-slate-500">DOB:</span> {history.dateOfBirth ? new Date(history.dateOfBirth).toLocaleDateString() : '—'}</p>
                    <p><span className="text-slate-500">Email:</span> {history.email || '—'}</p>
                    <p><span className="text-slate-500">City:</span> {history.city || '—'}</p>
                    <p><span className="text-slate-500">Address:</span> {history.address || '—'}</p>
                  </Card>
                  <Card className="p-4 space-y-2 text-sm">
                    <h3 className="font-semibold text-slate-800">Insurance Policies</h3>
                    {(history.insurances ?? []).length === 0 ? (
                      <p className="text-slate-400">No insurance policies on file.</p>
                    ) : (
                      history.insurances.map((ins: any) => (
                        <div key={ins.id} className="bg-slate-50 p-2 rounded">
                          <p className="font-medium">{ins.provider?.name ?? 'Provider'}</p>
                          <p className="text-xs text-slate-500">Policy: {ins.policyNumber} &middot; {ins.coveragePct}%</p>
                        </div>
                      ))
                    )}
                  </Card>
                </div>
              )}

              {tab === 'notes' && (
                <div className="space-y-3">
                  {(history.medicalRecords ?? []).length === 0 ? (
                    <Card className="p-6 text-sm text-slate-400 text-center">No SOAP clinical notes recorded yet.</Card>
                  ) : (
                    history.medicalRecords.map((mr: any) => (
                      <Card key={mr.id} className="p-4 space-y-2 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <Badge tone="blue">{mr.icd10Code || 'NOTE'}</Badge>{' '}
                            <span className="font-semibold text-slate-900">{mr.icd10Label || 'Consultation Note'}</span>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {new Date(mr.visitDate).toLocaleDateString()} &middot; Dr. {mr.doctor?.firstName} {mr.doctor?.lastName}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => downloadAuthFile(`/api/emr/${mr.id}/pdf`, `emr-${history.patientCode}.pdf`)}
                            className="text-xs text-blue-600 hover:underline"
                          >
                            Download PDF
                          </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                          <div className="bg-slate-50 p-2 rounded"><span className="font-semibold">S:</span> {mr.subjective}</div>
                          <div className="bg-slate-50 p-2 rounded"><span className="font-semibold">O:</span> {mr.objective}</div>
                          <div className="bg-slate-50 p-2 rounded"><span className="font-semibold">A:</span> {mr.assessment}</div>
                          <div className="bg-slate-50 p-2 rounded"><span className="font-semibold">P:</span> {mr.plan}</div>
                        </div>
                      </Card>
                    ))
                  )}
                </div>
              )}

              {tab === 'vitals' && (
                <Card className="p-4 overflow-x-auto">
                  {(history.vitals ?? []).length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-4">No vitals recorded yet.</p>
                  ) : (
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b text-xs uppercase text-slate-500 bg-slate-50">
                          <th className="px-3 py-2">Date</th>
                          <th className="px-3 py-2">Temp</th>
                          <th className="px-3 py-2">HR</th>
                          <th className="px-3 py-2">BP</th>
                          <th className="px-3 py-2">SpO2</th>
                          <th className="px-3 py-2">RR</th>
                          <th className="px-3 py-2">Weight</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.vitals.map((v: any) => (
                          <tr key={v.id} className="border-b border-slate-100">
                            <td className="px-3 py-2">{new Date(v.recordedAt).toLocaleString()}</td>
                            <td className="px-3 py-2">{v.temperatureC ?? '—'} &deg;C</td>
                            <td className="px-3 py-2">{v.heartRate ?? '—'} bpm</td>
                            <td className="px-3 py-2">{v.bpSystolic ?? '—'}/{v.bpDiastolic ?? '—'}</td>
                            <td className="px-3 py-2">{v.spo2 ?? '—'}%</td>
                            <td className="px-3 py-2">{v.respRate ?? '—'}</td>
                            <td className="px-3 py-2">{v.weightKg ?? '—'} kg</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </Card>
              )}

              {tab === 'appointments' && (
                <Card className="p-4 overflow-x-auto">
                  {(history.appointments ?? []).length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-4">No appointments found.</p>
                  ) : (
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b text-xs uppercase text-slate-500 bg-slate-50">
                          <th className="px-3 py-2">Date</th>
                          <th className="px-3 py-2">Doctor</th>
                          <th className="px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.appointments.map((a: any) => (
                          <tr key={a.id} className="border-b border-slate-100">
                            <td className="px-3 py-2">{new Date(a.scheduledAt).toLocaleString()}</td>
                            <td className="px-3 py-2">Dr. {a.doctor?.firstName} {a.doctor?.lastName}</td>
                            <td className="px-3 py-2"><Badge tone={a.status === 'COMPLETED' ? 'emerald' : 'amber'}>{a.status}</Badge></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </Card>
              )}

              {tab === 'prescriptions' && (
                <div className="space-y-2">
                  {(history.prescriptions ?? []).length === 0 ? (
                    <Card className="p-6 text-sm text-slate-400 text-center">No prescriptions found.</Card>
                  ) : (
                    history.prescriptions.map((rx: any) => (
                      <Card key={rx.id} className="p-4 text-sm">
                        <div className="flex justify-between mb-2">
                          <span className="font-mono text-xs text-slate-500">{new Date(rx.createdAt).toLocaleDateString()}</span>
                          <Badge tone="blue">{rx.items?.length ?? 0} meds</Badge>
                        </div>
                        <ul className="space-y-1 text-xs">
                          {(rx.items ?? []).map((it: any) => (
                            <li key={it.id} className="bg-slate-50 px-2.5 py-1.5 rounded">
                              <span className="font-medium">{it.medicineName ?? it.drugName ?? 'Medication'}</span> — {it.dosage ?? ''} {it.frequency ?? ''} {it.duration ?? ''}
                            </li>
                          ))}
                        </ul>
                      </Card>
                    ))
                  )}
                </div>
              )}

              {tab === 'billing' && (
                <Card className="p-4 overflow-x-auto">
                  {(history.invoices ?? []).length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-4">No invoices found.</p>
                  ) : (
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b text-xs uppercase text-slate-500 bg-slate-50">
                          <th className="px-3 py-2">Code</th>
                          <th className="px-3 py-2">Total</th>
                          <th className="px-3 py-2">Paid</th>
                          <th className="px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.invoices.map((inv: any) => (
                          <tr key={inv.id} className="border-b border-slate-100">
                            <td className="px-3 py-2 font-mono">{inv.invoiceCode}</td>
                            <td className="px-3 py-2">${Number(inv.totalAmount).toFixed(2)}</td>
                            <td className="px-3 py-2">${Number(inv.paidAmount).toFixed(2)}</td>
                            <td className="px-3 py-2"><Badge tone={inv.status === 'PAID' ? 'emerald' : 'amber'}>{inv.status}</Badge></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </Card>
              )}
            </>
          )}
        </div>
      </div>

      {noteOpen && (
        <QuickModal title={`New SOAP Note — ${history?.firstName} ${history?.lastName}`} onClose={() => setNoteOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createNoteMut.mutate(); }}>
            {err && <p className="text-xs text-rose-600 bg-rose-50 p-2 rounded">{err}</p>}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Attending Doctor</label>
              <select required value={noteForm.doctorId} onChange={(e) => setNoteForm({ ...noteForm, doctorId: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="">Select doctor...</option>
                {employees.map((d: any) => <option key={d.id} value={d.id}>{d.firstName} {d.lastName}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">ICD-10 Diagnosis</label>
              <select
                value={noteForm.icd10Code}
                onChange={(e) => {
                  const hit = icdList.find((c: any) => c.code === e.target.value);
                  setNoteForm({ ...noteForm, icd10Code: e.target.value, icd10Label: hit?.label ?? '' });
                }}
                className="w-full border rounded-md px-3 py-2 text-sm"
              >
                {icdList.map((c: any) => <option key={c.code} value={c.code}>{c.code} — {c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Subjective</label>
              <textarea required rows={2} value={noteForm.subjective} onChange={(e) => setNoteForm({ ...noteForm, subjective: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Objective</label>
              <textarea required rows={2} value={noteForm.objective} onChange={(e) => setNoteForm({ ...noteForm, objective: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Assessment</label>
              <textarea required rows={2} value={noteForm.assessment} onChange={(e) => setNoteForm({ ...noteForm, assessment: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Plan</label>
              <textarea required rows={2} value={noteForm.plan} onChange={(e) => setNoteForm({ ...noteForm, plan: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNoteOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={createNoteMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Save Note</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
