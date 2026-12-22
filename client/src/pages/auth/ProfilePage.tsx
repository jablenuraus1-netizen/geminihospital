import React, { useState } from 'react';
import { toast } from 'sonner';
import { useAuthStore } from '../../store/auth.store';
import { apiFetch } from '../../lib/api';
import { Badge, Button, Card, Input } from '../../components/ui/Primitives';

export function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [twoFA, setTwoFA] = useState(Boolean(user?.twoFactorEnabled));
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/auth/profile', { method: 'PATCH', body: JSON.stringify({ firstName, lastName, phone, twoFactorEnabled: twoFA }) });
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) });
      setCurrentPassword(''); setNewPassword('');
      toast.success('Password updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Password change failed');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Profile & Security</h1>
        <p className="text-sm text-slate-500">Manage account details, 2FA, and credentials.</p>
      </div>
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-semibold">{user?.email}</p>
            <div className="mt-1 flex gap-1.5">{user?.roles.map((r) => <Badge key={r} tone="emerald">{r}</Badge>)}</div>
          </div>
        </div>
        <form onSubmit={saveProfile} className="space-y-3 pt-2">
          <div className="grid sm:grid-cols-2 gap-3">
            <div><label className="text-xs font-medium">First Name</label><Input value={firstName} onChange={(e) => setFirstName(e.target.value)} /></div>
            <div><label className="text-xs font-medium">Last Name</label><Input value={lastName} onChange={(e) => setLastName(e.target.value)} /></div>
          </div>
          <div><label className="text-xs font-medium">Phone</label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={twoFA} onChange={(e) => setTwoFA(e.target.checked)} className="rounded accent-emerald-600" />
            Enable Two-Factor Authentication (2FA)
          </label>
          <Button type="submit">Save Profile</Button>
        </form>
      </Card>
      <Card className="p-6 space-y-4">
        <h2 className="font-semibold">Change Password</h2>
        <form onSubmit={changePassword} className="grid sm:grid-cols-2 gap-3">
          <Input type="password" placeholder="Current password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          <Input type="password" placeholder="New password (min 8 chars)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          <Button type="submit" className="w-fit">Update Password</Button>
        </form>
      </Card>
    </div>
  );
}
