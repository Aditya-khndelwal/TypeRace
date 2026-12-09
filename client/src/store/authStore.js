import { create } from 'zustand';
import { disconnectSocket } from '../socket.js';

const STORAGE_KEY = 'typerace_auth';

function loadInitialAuth() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { token: null, user: null };
    const parsed = JSON.parse(raw);
    return {
      token: typeof parsed?.token === 'string' ? parsed.token : null,
      user: parsed?.user || null,
    };
  } catch {
    return { token: null, user: null };
  }
}

function saveAuth(token, user) {
  try {
    if (!token || !user) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

const initial = loadInitialAuth();

export const useAuthStore = create((set) => ({
  token: initial.token,
  user: initial.user,

  setAuth: ({ token, user }) => {
    saveAuth(token, user);
    set({ token, user });
  },

  logout: () => {
    disconnectSocket();
    saveAuth(null, null);
    set({ token: null, user: null });
  },
}));
