import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

const DOCTOR_RE = /doctor|dr\.|physician|surgeon|consultant|cardiolog|neurolog|pediatr|orthop|gynecol|dermat|radiolog|anesthes|oncolog|specialist/i;

export function DoctorsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [onlyDoctors, setOnlyDoctors] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    departmentId: '',
    designation: 'Consultant Doctor',
    specialization: 'General Medicine',
    baseSalary: 5000,
    status: 'ACTIVE',
  });

  const { data: empRes, isLoading } = useQuery<any>({
    queryKey: ['doctors-list'],
    queryFn: () => apiFetch('/employees?limit=100'),
  });
  const { data: departments = [] } = useQuery<any[]>({
    queryKey: ['departments-list'],
    queryFn: async () => {
      const r = await apiFetch<any>('/departments');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });

  const allStaff: any[] = useMemo(
    () => (Array.isArray(empRes) ? empRes : empRes?.items ?? []),
    [empRes]
  );

  const doctors = useMemo(() => {
    const matched = allStaff.filter(
      (e) =>
        DOCTOR_RE.test(String(e.designation ?? '')) ||
        DOCTOR_RE.test(String(e.specialization ?? '')) ||
        String(e.firstName ?? '').startsWith('Dr')
    );
    const pool = onlyDoctors && matched.length > 0 ? matched : allStaff;
    const q = search.trim().toLowerCase();
    return pool.filter((e) => {
      if (deptFilter && e.departmentId !== deptFilter) return false;
      if (!q) return true;
      return `${e.firstName} ${e.lastName} ${e.email} ${e.designation ?? ''} ${e.specialization ?? ''} ${e.employeeCode ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [allStaff, onlyDoctors, deptFilter, search]);

  const activeCount = doctors.filter((d) => d.status === 'ACTIVE').length;
  const specCount = new Set(doctors.map((d) => d.specialization || d.designation).filter(Boolean)).size;

  const openAdd = () => {
    setEditing(null);
    setErr('');
    setForm({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      departmentId: departments[0]?.id ?? '',
      designation: 'Consultant Doctor',
      specialization: 'General Medicine',
      baseSalary: 5000,
      status: 'ACTIVE',
    });
    setModalOpen(true);
  };

  const openEdit = (d: any) => {
    setEditing(d);
    setErr('');
    setForm({
      firstName: d.firstName ?? '',
      lastName: d.lastName ?? '',
      email: d.email ?? '',
      phone: d.phone ?? '',
      departmentId: d.departmentId ?? '',
      designation: d.designation ?? 'Consultant Doctor',
      specialization: d.specialization ?? '',
      baseSalary: Number(d.baseSalary ?? 0),
      status: d.status ?? 'ACTIVE',
    });
    setModalOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        departmentId: form.departmentId || undefined,
        designation: form.designation.trim(),
        specialization: form.specialization.trim() || undefined,
        baseSalary: Number(form.baseSalary),
        status: form.status,
      };
      if (editing) {
        return apiFetch(`/employees/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }
      return apiFetch('/employees', {
        method: 'POST',
        body: JSON.stringify({ ...payload, joiningDate: new Date().toISOString() }),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['doctors-list'] });
      qc.invalidateQueries({ queryKey: ['employees-min'] });
      setModalOpen(false);
    },
    onError: (e: any) => setErr(e?.message || 'Failed to save doctor'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/employees/${id}`, {
        method: 'DELETE',
        body: JSON.stringify({ reason: 'Deactivated from Doctor Management' }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['doctors-list'] });
      qc.invalidateQueries({ queryKey: ['employees-min'] });
    },
  });

  const statusTone = (s: string): 'emerald' | 'amber' | 'rose' | 'neutral' =>
    s === 'ACTIVE' ? 'emerald' : s === 'ON_LEAVE' ? 'amber' : s === 'TERMINATED' ? 'rose' : 'neutral';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Doctors Management</h1>
          <p className="text-sm text-slate-500">Manage physicians, specialists, departments, and status.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => navigate('/appointments')}
            className="px-3 py-2 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-sm text-slate-700"
          >
            Appointments
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            + Add Doctor
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Card className="p-4">
          <p className="text-xs uppercase text-slate-500">Doctors Shown</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{doctors.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-slate-500">Active</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{activeCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-slate-500">Specialties</p>
          <p className="text-2xl font-bold text-blue-700 mt-1">{specCount}</p>
        </Card>
      </div>

      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search doctor name, specialty, email..."
            className="border border-slate-200 rounded-md px-3 py-1.5 text-sm w-64"
          />
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="border border-slate-200 rounded-md px-3 py-1.5 text-sm"
          >
            <option value="">All Departments</option>
            {departments.map((d: any) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={onlyDoctors}
              onChange={(e) => setOnlyDoctors(e.target.checked)}
            />
            <span>Doctors only</span>
          </label>
        </div>

        <div className="overflow-x-auto">
          {isLoading ? (
            <p className="text-sm text-slate-500 py-4">Loading doctors...</p>
          ) : doctors.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">No doctors match your filter.</p>
          ) : (
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">Doctor</th>
                  <th className="px-3 py-2">Specialty / Designation</th>
                  <th className="px-3 py-2">Department</th>
                  <th className="px-3 py-2">Contact</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {doctors.map((d: any) => (
                  <tr key={d.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono text-xs">{d.employeeCode}</td>
                    <td className="px-3 py-2 font-medium text-slate-900">{d.firstName} {d.lastName}</td>
                    <td className="px-3 py-2">{d.specialization || d.designation || '—'}</td>
                    <td className="px-3 py-2">{d.department?.name ?? '—'}</td>
                    <td className="px-3 py-2 text-xs text-slate-600">{d.phone || d.email}</td>
                    <td className="px-3 py-2"><Badge tone={statusTone(d.status)}>{d.status}</Badge></td>
                    <td className="px-3 py-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/appointments?doctorId=${d.id}`)}
                        className="px-2 py-1 text-xs rounded border border-blue-300 text-blue-700 hover:bg-blue-50"
                      >
                        Book
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(d)}
                        className="px-2 py-1 text-xs rounded border border-slate-300 hover:bg-slate-100"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Deactivate ${d.firstName} ${d.lastName}?`)) {
                            deleteMut.mutate(d.id);
                          }
                        }}
                        className="px-2 py-1 text-xs rounded border border-rose-300 text-rose-700 hover:bg-rose-50"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {modalOpen && (
        <QuickModal title={editing ? 'Edit Doctor' : 'Add Doctor'} onClose={() => setModalOpen(false)}>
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
                <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
                <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
                <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Specialization</label>
                <input required value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" placeholder="Cardiology, Pediatrics..." />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Designation</label>
                <input required value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Department</label>
                <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="w-full border rounded-md px-2 py-2 text-sm">
                  <option value="">None</option>
                  {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Base Salary</label>
                <input type="number" min={0} value={form.baseSalary} onChange={(e) => setForm({ ...form, baseSalary: Number(e.target.value) })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full border rounded-md px-2 py-2 text-sm">
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="ON_LEAVE">ON_LEAVE</option>
                  <option value="TERMINATED">TERMINATED</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={saveMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50">
                {saveMut.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Add Doctor'}
              </button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
