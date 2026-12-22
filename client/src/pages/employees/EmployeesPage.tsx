import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal, downloadAuthFile } from '../../components/ui/QuickModal';

export function EmployeesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    departmentId: '',
    designation: '',
    baseSalary: 3000,
    status: 'ACTIVE',
  });

  const params = new URLSearchParams({ limit: '100' });
  if (search.trim()) params.set('search', search.trim());
  if (deptFilter) params.set('departmentId', deptFilter);
  if (statusFilter) params.set('status', statusFilter);

  const { data: res, isLoading } = useQuery<any>({
    queryKey: ['employees', search, deptFilter, statusFilter],
    queryFn: () => apiFetch(`/employees?${params.toString()}`),
  });
  const items: any[] = Array.isArray(res) ? res : res?.items ?? [];

  const { data: departments = [] } = useQuery<any[]>({
    queryKey: ['departments-list'],
    queryFn: async () => {
      const r = await apiFetch<any>('/departments');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });

  const openAdd = () => {
    setEditing(null);
    setErr('');
    setForm({ firstName: '', lastName: '', email: '', phone: '', departmentId: departments[0]?.id ?? '', designation: '', baseSalary: 3000, status: 'ACTIVE' });
    setOpen(true);
  };

  const openEdit = (e: any) => {
    setEditing(e);
    setErr('');
    setForm({
      firstName: e.firstName ?? '',
      lastName: e.lastName ?? '',
      email: e.email ?? '',
      phone: e.phone ?? '',
      departmentId: e.departmentId ?? '',
      designation: e.designation ?? '',
      baseSalary: Number(e.baseSalary ?? 0),
      status: e.status ?? 'ACTIVE',
    });
    setOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = { ...form, departmentId: form.departmentId || undefined, baseSalary: Number(form.baseSalary) };
      return editing
        ? apiFetch(`/employees/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
        : apiFetch('/employees', { method: 'POST', body: JSON.stringify({ ...payload, joiningDate: new Date().toISOString() }) });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      qc.invalidateQueries({ queryKey: ['employees-min'] });
      qc.invalidateQueries({ queryKey: ['doctors-list'] });
      setOpen(false);
    },
    onError: (e: any) => setErr(e?.message || 'Failed to save employee'),
  });

  const delMut = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/employees/${id}`, { method: 'DELETE', body: JSON.stringify({ reason: 'Deactivated by admin' }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      qc.invalidateQueries({ queryKey: ['employees-min'] });
    },
  });

  const tone = (s: string): 'emerald' | 'amber' | 'rose' | 'neutral' =>
    s === 'ACTIVE' ? 'emerald' : s === 'ON_LEAVE' ? 'amber' : s === 'TERMINATED' ? 'rose' : 'neutral';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Employees &amp; Staff</h1>
          <p className="text-sm text-slate-500">Manage hospital staff records, departments, salaries, and CSV export.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => downloadAuthFile('/api/employees/export/csv', 'employees-export.csv')} className="px-3 py-2 text-sm rounded-md border border-slate-300 bg-white hover:bg-slate-50">Export CSV</button>
          <button type="button" onClick={openAdd} className="px-4 py-2 text-sm rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium">+ Add Employee</button>
        </div>
      </div>

      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search staff..." className="border border-slate-200 rounded-md px-3 py-1.5 text-sm w-56" />
          <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="border border-slate-200 rounded-md px-3 py-1.5 text-sm">
            <option value="">All Departments</option>
            {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-slate-200 rounded-md px-3 py-1.5 text-sm">
            <option value="">All Status</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="ON_LEAVE">ON_LEAVE</option>
            <option value="TERMINATED">TERMINATED</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          {isLoading ? <p className="text-sm text-slate-500 py-4">Loading staff...</p> : (
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Designation</th>
                  <th className="px-3 py-2">Department</th>
                  <th className="px-3 py-2">Salary</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((e: any) => (
                  <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono text-xs">{e.employeeCode}</td>
                    <td className="px-3 py-2 font-medium text-slate-900">{e.firstName} {e.lastName}</td>
                    <td className="px-3 py-2 text-xs">{e.designation}</td>
                    <td className="px-3 py-2 text-xs">{e.department?.name ?? '—'}</td>
                    <td className="px-3 py-2 text-xs">${Number(e.baseSalary ?? 0).toLocaleString()}</td>
                    <td className="px-3 py-2"><Badge tone={tone(e.status)}>{e.status}</Badge></td>
                    <td className="px-3 py-2 flex gap-1.5">
                      <button type="button" onClick={() => openEdit(e)} className="px-2 py-1 text-xs rounded border border-slate-300 hover:bg-slate-100">Edit</button>
                      <button type="button" onClick={() => { if (window.confirm(`Deactivate ${e.firstName} ${e.lastName}?`)) delMut.mutate(e.id); }} className="px-2 py-1 text-xs rounded border border-rose-300 text-rose-700 hover:bg-rose-50">Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {open && (
        <QuickModal title={editing ? 'Edit Employee' : 'Add Employee'} onClose={() => setOpen(false)}>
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
                <label className="block text-xs font-medium text-slate-600 mb-1">Designation</label>
                <input required value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Department</label>
                <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="w-full border rounded-md px-2 py-2 text-sm">
                  <option value="">None</option>
                  {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Base Salary ($)</label>
                <input required type="number" min={0} value={form.baseSalary} onChange={(e) => setForm({ ...form, baseSalary: Number(e.target.value) })} className="w-full border rounded-md px-3 py-2 text-sm" />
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
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={saveMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">{editing ? 'Save Changes' : 'Add Employee'}</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
