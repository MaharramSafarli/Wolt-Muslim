import { create } from 'zustand';
import { api, setApiToken, setOnUnauthorized } from '@/lib/api';
import { secureStorage } from '@/lib/storage';
import type { User } from '@/lib/types';

const TOKEN_KEY = 'auth_token';

interface AuthState {
  ready: boolean;
  token: string | null;
  user: User | null;
  bootstrap: () => Promise<void>;
  setSession: (token: string, user: User) => Promise<void>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuth = create<AuthState>((set, get) => ({
  ready: false,
  token: null,
  user: null,

  bootstrap: async () => {
    setOnUnauthorized(() => void get().logout());
    const token = await secureStorage.get(TOKEN_KEY);
    if (token) {
      setApiToken(token);
      try {
        const user = await api.get<User>('/auth/me');
        set({ token, user });
      } catch {
        setApiToken(null);
        await secureStorage.remove(TOKEN_KEY);
      }
    }
    set({ ready: true });
  },

  setSession: async (token, user) => {
    setApiToken(token);
    await secureStorage.set(TOKEN_KEY, token);
    set({ token, user });
  },

  refreshUser: async () => {
    const user = await api.get<User>('/auth/me');
    set({ user });
  },

  logout: async () => {
    api.post('/auth/push-token', { token: null }).catch(() => {});
    setApiToken(null);
    await secureStorage.remove(TOKEN_KEY);
    set({ token: null, user: null });
  },
}));
