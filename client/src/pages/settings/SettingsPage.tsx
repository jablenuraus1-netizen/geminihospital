import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

export function SettingsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'settings' | 'roles' | 'backups'>('settings');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ key: '', value: '', group: 'GENERAL' });

  const { data, isLoading } = useQuery<{ settings: any[]; roles: any[]; backups: any[] }>({
    queryKey: ['system-settings'],
    queryFn: () => apiFetch('/system/settings'),
  });

  const saveMut = useMutation({
    mutationFn: () => apiFetch('/system/settings', { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['system-settings'] }); setOpen(false); setForm({ key: '', value: '', group: 'GENERAL' }); },
  });

  const backupMut = useMutation({
    mutationFn: () => apiFetch('/system/backup', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['system-settings'] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Settings &amp; RBAC</h1>
          <p className="text-sm text-slate-500">System configuration, roles, and database backups.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => backupMut.mutate()} disabled={backupMut.isPending} className="px-3 py-2 text-sm rounded-md border border-slate-300 bg-white hover:bg-slate-50">
            {backupMut.isPending ? 'Backing up...' : 'Run Backup'}
          </button>
          <button type="button" onClick={() => setOpen(true)} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white font-medium">+ Add Setting</button>
        </div>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={() => setTab('settings')} className={`px-3 py-1.5 text-sm rounded-md font-medium ${tab === 'settings' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200'}`}>Settings ({data?.settings?.length ?? 0})</button>
        <button type="button" onClick={() => setTab('roles')} className={`px-3 py-1.5 text-sm rounded-md font-medium ${tab === 'roles' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200'}`}>RBAC Roles ({data?.roles?.length ?? 0})</button>
        <button type="button" onClick={() => setTab('backups')} className={`px-3 py-1.5 text-sm rounded-md font-medium ${tab === 'backups' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200'}`}>Backups ({data?.backups?.length ?? 0})</button>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading settings...</p> : tab === 'settings' ? (
          <table className="w-full text-sm text-left border-collapse">
            <thead><tr className="border-b text-xs uppercase text-slate-500 bg-slate-50"><th className="px-3 py-2">Group</th><th className="px-3 py-2">Key</th><th className="px-3 py-2">Value</th></tr></thead>
            <tbody>
              {(data?.settings ?? []).map((s: any) => (
                <tr key={s.id} className="border-b border-slate-100">
                  <td className="px-3 py-2"><Badge tone="blue">{s.group}</Badge></td>
                  <td className="px-3 py-2 font-mono text-xs">{s.key}</td>
                  <td className="px-3 py-2">{s.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : tab === 'roles' ? (
          <table className="w-full text-sm text-left border-collapse">
            <thead><tr className="border-b text-xs uppercase text-slate-500 bg-slate-50"><th className="px-3 py-2">Role</th><th className="px-3 py-2">Users</th><th className="px-3 py-2">Permissions</th></tr></thead>
            <tbody>
              {(data?.roles ?? []).map((r: any) => (
                <tr key={r.id} className="border-b border-slate-100">
                  <td className="px-3 py-2 font-medium">{r.name}</td>
                  <td className="px-3 py-2"><Badge tone="blue">{r._count?.userRoles ?? 0}</Badge></td>
                  <td className="px-3 py-2"><Badge tone="emerald">{r._count?.rolePermissions ?? 0}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm text-left border-collapse">
            <thead><tr className="border-b text-xs uppercase text-slate-500 bg-slate-50"><th className="px-3 py-2">File</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Date</th></tr></thead>
            <tbody>
              {(data?.backups ?? []).map((b: any) => (
                <tr key={b.id} className="border-b border-slate-100">
                  <td className="px-3 py-2 font-mono text-xs">{b.fileName}</td>
                  <td className="px-3 py-2"><Badge tone="emerald">{b.status}</Badge></td>
                  <td className="px-3 py-2 text-xs">{new Date(b.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {open && (
        <QuickModal title="Save Setting" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); saveMut.mutate(); }}>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Key</label><input required value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" placeholder="hospital_name" /></div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Value</label><input required value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" /></div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Group</label><input value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" /></div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={saveMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Save</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
