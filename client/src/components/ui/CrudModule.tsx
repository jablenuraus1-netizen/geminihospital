import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, downloadAuthedFile } from '../../lib/api';
import { Badge, Button, Card, Input, Select } from './Primitives';

export interface FieldDef {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'select' | 'checkbox' | 'textarea';
  options?: string[];
  required?: boolean;
  defaultValue?: string | number | boolean;
}

export interface CrudResourceConfig {
  key: string;
  label: string;
  fields: FieldDef[];
  pdfAction?: { path: (id: string) => string; filename: (id: string) => string; label: string };
}

function CrudSection({ config }: { config: CrudResourceConfig }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [form, setForm] = useState<Record<string, string | boolean>>({});

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['crud', config.key],
    queryFn: () => apiFetch<Record<string, unknown>[]>(`/crud/${config.key}`),
  });

  const openCreate = () => {
    const initial: Record<string, string | boolean> = {};
    config.fields.forEach((f) => {
      if (f.type === 'checkbox') initial[f.name] = Boolean(f.defaultValue ?? false);
      else initial[f.name] = f.defaultValue !== undefined ? String(f.defaultValue) : '';
    });
    setEditing(null);
    setForm(initial);
    setModalOpen(true);
  };

  const openEdit = (row: Record<string, unknown>) => {
    const initial: Record<string, string | boolean> = {};
    config.fields.forEach((f) => {
      const val = row[f.name];
      if (f.type === 'checkbox') initial[f.name] = Boolean(val);
      else if (f.type === 'date' && typeof val === 'string') initial[f.name] = val.slice(0, 10);
      else initial[f.name] = val !== null && val !== undefined ? String(val) : '';
    });
    setEditing(row);
    setForm(initial);
    setModalOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: () => {
      const path = editing ? `/crud/${config.key}/${String(editing.id)}` : `/crud/${config.key}`;
      const method = editing ? 'PATCH' : 'POST';
      return apiFetch(path, { method, body: JSON.stringify(form) });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['crud', config.key] });
      toast.success(editing ? `${config.label} updated` : `${config.label} created`);
      setModalOpen(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/crud/${config.key}/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['crud', config.key] });
      toast.success('Record deleted');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
  }, [rows, search]);

  const cols = config.fields.slice(0, 6);

  return (
    <Card className="p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold">{config.label}</h2>
          <Badge tone="emerald">{filtered.length}</Badge>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <Input
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 py-1.5 w-44 text-xs"
            />
          </div>
          <Button onClick={openCreate} className="py-1.5 px-3 text-xs">
            <Plus className="h-3.5 w-3.5" /> Add New
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-xs text-slate-500 py-4">Loading...</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
          No records found. Click <strong>+ Add New</strong> to create one.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                {cols.map((c) => <th key={c.name} className="py-2 pr-3">{c.label}</th>)}
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const id = String(row.id ?? '');
                return (
                  <tr key={id} className="border-b border-slate-100 dark:border-slate-800/60">
                    {cols.map((c) => {
                      const val = row[c.name];
                      const text = typeof val === 'boolean' ? (val ? 'Yes' : 'No') : String(val ?? '—').slice(0, 42);
                      return <td key={c.name} className="py-2 pr-3">{text}</td>;
                    })}
                    <td className="py-1.5 text-right whitespace-nowrap space-x-1">
                      {config.pdfAction && (
                        <Button
                          variant="secondary"
                          className="py-0.5 px-2 text-[11px]"
                          onClick={() => downloadAuthedFile(config.pdfAction!.path(id), config.pdfAction!.filename(id))}
                        >
                          {config.pdfAction.label}
                        </Button>
                      )}
                      <Button variant="ghost" className="py-1 px-1.5" onClick={() => openEdit(row)} title="Edit">
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        className="py-1 px-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        onClick={() => { if (window.confirm('Delete this record?')) deleteMut.mutate(id); }}
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold">{editing ? `Edit ${config.label}` : `New ${config.label}`}</h3>
              <Button variant="ghost" className="p-1" onClick={() => setModalOpen(false)}><X className="h-4 w-4" /></Button>
            </div>
            <form
              onSubmit={(e) => { e.preventDefault(); saveMut.mutate(); }}
              className="space-y-3"
            >
              {config.fields.map((f) => (
                <div key={f.name}>
                  {f.type === 'checkbox' ? (
                    <label className="flex items-center gap-2 text-sm font-medium pt-1">
                      <input
                        type="checkbox"
                        checked={Boolean(form[f.name])}
                        onChange={(e) => setForm({ ...form, [f.name]: e.target.checked })}
                        className="accent-emerald-600"
                      />
                      {f.label}
                    </label>
                  ) : (
                    <>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                        {f.label} {f.required && <span className="text-rose-500">*</span>}
                      </label>
                      {f.type === 'select' ? (
                        <Select
                          required={f.required}
                          value={String(form[f.name] ?? '')}
                          onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                        >
                          <option value="">Select {f.label}...</option>
                          {(f.options ?? []).map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                        </Select>
                      ) : f.type === 'textarea' ? (
                        <textarea
                          required={f.required}
                          rows={3}
                          value={String(form[f.name] ?? '')}
                          onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      ) : (
                        <Input
                          type={f.type ?? 'text'}
                          step={f.type === 'number' ? 'any' : undefined}
                          required={f.required}
                          value={String(form[f.name] ?? '')}
                          onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                        />
                      )}
                    </>
                  )}
                </div>
              ))}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={saveMut.isPending}>
                  {saveMut.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Create Record'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </Card>
  );
}

export function CrudModulePage({
  title,
  subtitle,
  resources,
}: {
  title: string;
  subtitle: string;
  resources: CrudResourceConfig[];
}) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="text-sm text-slate-500">{subtitle}</p>
      </div>
      {resources.map((r) => <CrudSection key={r.key} config={r} />)}
    </div>
  );
}
