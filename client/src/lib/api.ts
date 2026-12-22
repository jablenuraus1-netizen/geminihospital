import { useAuthStore } from '../store/auth.store';

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  error: string | null;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = useAuthStore.getState().accessToken;
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`/api${path}`, { ...init, headers });
  if (res.status === 401 && path !== '/auth/login') {
    const refreshToken = useAuthStore.getState().refreshToken;
    if (refreshToken) {
      const r = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (r.ok) {
        const json = (await r.json()) as ApiEnvelope<{ accessToken: string }>;
        useAuthStore.getState().setAccessToken(json.data.accessToken);
        headers.set('Authorization', `Bearer ${json.data.accessToken}`);
        const retry = await fetch(`/api${path}`, { ...init, headers });
        const retryJson = (await retry.json()) as ApiEnvelope<T>;
        if (!retryJson.success) throw new Error(retryJson.error ?? 'Request failed');
        return retryJson.data;
      }
    }
    useAuthStore.getState().logout();
  }

  const json = (await res.text().then((t) => { if (!t) throw new Error("Backend API is not responding on port 3001. Run START_HMS.bat."); return JSON.parse(t); })) as ApiEnvelope<T>;
  if (!res.ok || !json.success) throw new Error(json.error ?? 'Request failed');
  return json.data;
}

export async function downloadAuthedFile(path: string, filename: string) {
  const token = useAuthStore.getState().accessToken;
  const res = await fetch(`/api${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new Error('Export failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
