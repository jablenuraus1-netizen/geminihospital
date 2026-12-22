import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';
import { QuickModal } from '../../components/ui/QuickModal';

export function NotificationsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', body: '', audience: 'ALL' });

  const { data, isLoading } = useQuery<{ notifications: any[]; announcements: any[] }>({
    queryKey: ['system-notifications'],
    queryFn: () => apiFetch('/system/notifications'),
  });

  const readMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/system/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['system-notifications'] }),
  });

  const postMut = useMutation({
    mutationFn: () => apiFetch('/system/announcements', { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['system-notifications'] }); setOpen(false); setForm({ title: '', body: '', audience: 'ALL' }); },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifications &amp; Announcements</h1>
          <p className="text-sm text-slate-500">System alerts and hospital-wide announcements.</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-medium">+ Post Announcement</button>
      </div>

      {isLoading ? <Card className="p-6 text-sm text-slate-500">Loading...</Card> : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-4 space-y-2">
            <h2 className="text-base font-semibold text-slate-800">Notifications ({data?.notifications?.length ?? 0})</h2>
            <div className="space-y-2">
              {(data?.notifications ?? []).map((n: any) => (
                <div key={n.id} className={`p-3 rounded-md border text-sm flex items-start justify-between gap-2 ${n.isRead ? 'bg-white border-slate-100' : 'bg-blue-50 border-blue-200'}`}>
                  <div>
                    <p className="font-medium text-slate-900">{n.title ?? n.type ?? 'Alert'}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{n.message ?? n.body ?? ''}</p>
                  </div>
                  {!n.isRead && (
                    <button type="button" onClick={() => readMut.mutate(n.id)} className="text-xs text-blue-700 hover:underline shrink-0">Mark Read</button>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4 space-y-2">
            <h2 className="text-base font-semibold text-slate-800">Announcements ({data?.announcements?.length ?? 0})</h2>
            <div className="space-y-2">
              {(data?.announcements ?? []).map((a: any) => (
                <div key={a.id} className="p-3 rounded-md border border-slate-200 bg-slate-50 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900">{a.title}</p>
                    <Badge tone="blue">{a.audience}</Badge>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{a.body}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {open && (
        <QuickModal title="Post Announcement" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); postMut.mutate(); }}>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Title</label><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" /></div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Audience</label>
              <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm">
                <option value="ALL">ALL</option>
                <option value="DOCTORS">DOCTORS</option>
                <option value="NURSES">NURSES</option>
                <option value="ADMIN">ADMIN</option>
              </select>
            </div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Message</label><textarea required rows={3} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="w-full border rounded-md px-3 py-2 text-sm" /></div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm border rounded-md">Cancel</button>
              <button type="submit" disabled={postMut.isPending} className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white">Post</button>
            </div>
          </form>
        </QuickModal>
      )}
    </div>
  );
}
