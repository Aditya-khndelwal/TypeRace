import { create } from 'zustand';

export const useToastStore = create((set) => ({
  toast: null,
  showToast: (message) => set({ toast: { message } }),
  dismissToast: (toast) => set((state) => state.toast === toast ? { toast: null } : state),
}));
