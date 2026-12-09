import React, { useEffect } from 'react';
import { useToastStore } from '../store/toastStore.js';

export function Feedback({ state, children }) {
  return (
    <p role={state === 'error' ? 'alert' : 'status'}
      className={state === 'error' ? 'text-sm text-error' : 'text-sm text-correct/75'}>
      {children}
    </p>
  );
}

export function Toast() {
  const { toast, dismissToast } = useToastStore();
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => dismissToast(toast), 4000);
    return () => window.clearTimeout(timer);
  }, [toast, dismissToast]);

  return toast ? (
    <div role="status" className="fixed inset-x-4 bottom-4 z-40 mx-auto w-fit max-w-[calc(100%-2rem)] rounded-lg border border-accent/50 bg-surface px-4 py-3 text-sm text-accent shadow-lg">
      {toast.message}
    </div>
  ) : null;
}
