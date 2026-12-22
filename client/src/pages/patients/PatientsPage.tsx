import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal, downloadAuthFile } from '../../components/ui/QuickModal';

export function PatientsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    gender: 'MALE',
    bloodGroup: 'O+',
    dateOfBirth: '1990-01-01',
    city: '',
    address: '',
  });

  const { data: res, isLoading } = useQuery<any>({
    queryKey: ['patients', search],
    queryFn: () => apiFetch(`/patients?limit=50${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ''}`),
  });
  const items: any[] = Array.isArray(res) ? res : res?.items ?? [];

  const openAdd = () => {
    setEditing(null);
    setErr('');
    setForm({ firstName: '', lastName: '', phone: '', email: '', gender: 'MALE', bloodGroup: 'O+', dateOfBirth: '1990-01-01', city: '', address: '' });
    setOpen(true);
  };

  const openEdit = (p: any) => {
    setEditing(p);
    setErr('');
    setForm({
      firstName: p.firstName ?? '',
      lastName: p.lastName ?? '',
      phone: p.phone ?? '',
      email: p.email ?? '',
      gender: p.gender ?? 'MALE',
      bloodGroup: p.bloodGroup ?? 'O+',
      dateOfBirth: p.dateOfBirth ? String(p.dateOfBirth).slice(0, 10) : '1990-01-01',
      city: p.city ?? '',
      address: p.address ?? '',
    });
    setOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = {
        ...form,
        email: form.email.trim() || undefined,
        dateOfBirth: form.dateOfBirth ? new Date(form.dateOfBirth).toISOString() : undefined,
      };
      return editing
        ? apiFetch(`/patients/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
        : apiFetch('/patients', { method: 'POST', body: JSON.stringify(payload) });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patients'] });
      qc.invalidateQueries({ queryKey: ['patients-min'] });
      qc.invalidateQueries({ queryKey: ['emr-patients'] });
      setOpen(false);
    },
    onError: (e: any) => setErr(e?.message || 'Failed to save patient'),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patients</h1>
          <p className="text-sm text-slate-500">Register, edit, export patients, print ID cards, and open medical history.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => downloadAuthFile('/api/patients/export/csv', 'patients-export.csv')} className="px-3 py-2 text-sm rounded-md border border-slate-300 bg-white hover:bg-slate-50">Export CSV</button>
          <button type="button" onClick={openAdd} className="px-4 py-2 text-sm rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium">+ Add Patient</button>
        </div>
      </div>

      <Card className="p-4 space-y-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, code, or phone..."
          className="border border-slate-200 rounded-md px-3 py-1.5 text-sm w-64"
        />

        <div className="overflow-x-auto">
          {isLoading ? <p className="text-sm text-slate-500 py-4">Loading patients...</p> : (
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Phone</th>
                  <th className="px-3 py-2">Gender</th>
                  <th className="px-3 py-2">Blood</th>
                  <th className="px-3 py-2">City</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((p: any) => (
                  <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono text-xs">{p.patientCode}</td>
                    <td className="px-3 py-2 font-medium text-slate-900">{p.firstName} {p.lastName}</td>
                    <td className="px-3 py-2 text-xs">{p.phone}</td>
                    <td className="px-3 py-2 text-xs">{p.gender}</td>
                    <td className="px-3 py-2"><Badge tone="blue">{p.bloodGroup ?? '—'}</Badge></td>
                    <td className="px-3 py-2 text-xs">{p.city ?? '—'}</td>
                    <td className="px-3 py-2 flex flex-wrap gap-1.5">
                      <button type="button" onClick={() => navigate(`/emr?patientId=${p.id}`)} className="px-2 py-1 text-xs rounded border border-blue-300 text-blue-700 hover:bg-blue-50">History</button>
                      <button type="button" onClick={() => openEdit(p)} className="px-2 py-1 text-xs rounded border border-slate-300 hover:bg-slate-100">Edit</button>
                      <button type="button" onClick={() => downloadAuthFile(`/api/patients/${p.id}/id-card`, `id-card-${p.patientCode}.pdf`)} className="text-xs text-blue-600 hover:underline px-1">ID PDF</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {open && (
        <QuickModal title={editing ? 'Edit Patient' : 'Register Patient'} onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); saveMut.mutate(); }}>
            {err && <p className="text-xs text-rose-600 bg-rose-50 p-2 rounded">{err}</p>}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">First Name</label>
                <input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Last Name</label>
                <input required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
                <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Email (optional)</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Gender</label>
                <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="w-full border rounded-md px-2 py-2 text-sm">
                  <option value="MALE">MALE</option>
                  <option value="FEMALE">FEMALE</option>
                  <option value="OTHER">OTHER</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Blood Group</label>
                <select value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })} className="w-full border rounded-md px-2 py-2 text-sm">
                  {['A+','A-','B+','B-','O+','O-','AB+','AB-'].map((bg) => <option key={bg} value={bg}>{bg}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Date of Birth</label>
                <input required type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className="w-full border rounded-md px-2 py-2 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">City</label>
                <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Address</label>
                <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={saveMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">{editing ? 'Save Changes' : 'Register'}</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
