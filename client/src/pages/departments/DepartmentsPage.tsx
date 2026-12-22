import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

export function DepartmentsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({ name: '', code: '', description: '' });

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ['departments'],
    queryFn: () => apiFetch('/departments'),
  });

  const saveMut = useMutation({
    mutationFn: () =>
      editing
        ? apiFetch(`/departments/${editing.id}`, { method: 'PATCH', body: JSON.stringify(form) })
        : apiFetch('/departments', { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] });
      qc.invalidateQueries({ queryKey: ['departments-list'] });
      setOpen(false);
    },
  });

  const delMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/departments/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['departments'] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Departments</h1>
          <p className="text-sm text-slate-500">Manage hospital departments and staff assignments.</p>
        </div>
        <button type="button" onClick={() => { setEditing(null); setForm({ name: '', code: '', description: '' }); setOpen(true); }} className="px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-medium">+ Add Department</button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading departments...</p> : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Description</th>
                <th className="px-3 py-2">Staff</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((d: any) => (
                <tr key={d.id} className="border-b border-slate-100">
                  <td className="px-3 py-2 font-mono text-xs">{d.code ?? '—'}</td>
                  <td className="px-3 py-2 font-medium">{d.name}</td>
                  <td className="px-3 py-2 text-xs text-slate-500">{d.description ?? '—'}</td>
                  <td className="px-3 py-2"><Badge tone="blue">{d._count?.employees ?? 0}</Badge></td>
                  <td className="px-3 py-2 flex gap-2">
                    <button type="button" onClick={() => { setEditing(d); setForm({ name: d.name ?? '', code: d.code ?? '', description: d.description ?? '' }); setOpen(true); }} className="px-2 py-1 text-xs rounded border border-slate-300 hover:bg-slate-100">Edit</button>
                    <button type="button" onClick={() => { if (window.confirm(`Delete ${d.name}?`)) delMut.mutate(d.id); }} className="px-2 py-1 text-xs rounded border border-rose-300 text-rose-700 hover:bg-rose-50">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title={editing ? 'Edit Department' : 'Add Department'} onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); saveMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Code</label>
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" placeholder="CARD, EMER..." />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
              <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={saveMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">{editing ? 'Save' : 'Create'}</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
