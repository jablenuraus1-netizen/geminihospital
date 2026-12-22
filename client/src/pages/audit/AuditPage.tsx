import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { Badge, Card } from '../../components/ui/Primitives';

export function AuditPage() {
  const [action, setAction] = useState('');
  const { data: logs = [], isLoading } = useQuery<any[]>({
    queryKey: ['audit-logs', action],
    queryFn: () => apiFetch(`/system/audit${action ? `?action=${action}` : ''}`),
  });

  const tone = (a: string): 'emerald' | 'blue' | 'amber' | 'rose' | 'neutral' =>
    a === 'CREATE' ? 'emerald' : a === 'UPDATE' ? 'blue' : a === 'DELETE' ? 'rose' : a === 'VIEW_PHI' ? 'amber' : 'neutral';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Audit Logs</h1>
          <p className="text-sm text-slate-500">Compliance trail of user actions and PHI access.</p>
        </div>
        <select value={action} onChange={(e) => setAction(e.target.value)} className="border rounded-md px-3 py-1.5 text-sm bg-white">
          <option value="">All Actions</option>
          <option value="CREATE">CREATE</option>
          <option value="UPDATE">UPDATE</option>
          <option value="DELETE">DELETE</option>
          <option value="VIEW_PHI">VIEW_PHI</option>
        </select>
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? <p className="text-sm text-slate-500">Loading audit logs...</p> : (
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 bg-slate-50">
                <th className="px-3 py-2">Time</th>
                <th className="px-3 py-2">User</th>
                <th className="px-3 py-2">Action</th>
                <th className="px-3 py-2">Entity</th>
                <th className="px-3 py-2">Record ID</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l: any) => (
                <tr key={l.id} className="border-b border-slate-100">
                  <td className="px-3 py-2 text-xs">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="px-3 py-2 text-xs">{l.user?.email ?? 'System'}</td>
                  <td className="px-3 py-2"><Badge tone={tone(l.action)}>{l.action}</Badge></td>
                  <td className="px-3 py-2 text-xs font-medium">{l.entity}</td>
                  <td className="px-3 py-2 font-mono text-xs text-slate-500">{l.entityId ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
