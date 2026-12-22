import { create } from 'zustand';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  twoFactorEnabled?: boolean;
  roles: string[];
  employeeId?: string | null;
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  setSession: (user: AuthUser, accessToken: string, refreshToken: string) => void;
  setAccessToken: (token: string) => void;
  logout: () => void;
}

const storedUser = localStorage.getItem('hms_user');

export const useAuthStore = create<AuthState>((set) => ({
  user: storedUser ? (JSON.parse(storedUser) as AuthUser) : null,
  accessToken: localStorage.getItem('hms_access_token'),
  refreshToken: localStorage.getItem('hms_refresh_token'),
  setSession: (user, accessToken, refreshToken) => {
    localStorage.setItem('hms_user', JSON.stringify(user));
    localStorage.setItem('hms_access_token', accessToken);
    localStorage.setItem('hms_refresh_token', refreshToken);
    set({ user, accessToken, refreshToken });
  },
  setAccessToken: (accessToken) => {
    localStorage.setItem('hms_access_token', accessToken);
    set({ accessToken });
  },
  logout: () => {
    localStorage.removeItem('hms_user');
    localStorage.removeItem('hms_access_token');
    localStorage.removeItem('hms_refresh_token');
    set({ user: null, accessToken: null, refreshToken: null });
  },
}));
