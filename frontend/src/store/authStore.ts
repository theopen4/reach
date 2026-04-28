'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '@/types';

interface AuthStore {
  user: User | null;
  token: string | null;
  setUser: (user: User) => void;
  setToken: (token: string) => void;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      setUser: (user) => set({ user }),
      setToken: (token) => {
        if (typeof window !== 'undefined') {
          localStorage.setItem('reach_token', token);
        }
        set({ token });
      },
      setAuth: (user, token) => {
        if (typeof window !== 'undefined') {
          localStorage.setItem('reach_token', token);
        }
        set({ user, token });
      },
      logout: () => {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('reach_token');
        }
        set({ user: null, token: null });
      },
    }),
    {
      name: 'reach-auth',
      partialize: (state) => ({ user: state.user, token: state.token }),
    }
  )
);
