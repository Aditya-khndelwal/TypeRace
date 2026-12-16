import React from 'react';

const SHORTCUTS = [
  { keys: 'Tab + Enter', desc: 'Instant restart in Solo Practice' },
  { keys: 'Backspace', desc: 'Correct current error (error-stop mode)' },
  { keys: '?', desc: 'Open or close this shortcuts guide' },
  { keys: 'Esc', desc: 'Close open modal or drawer' },
];

export default function ShortcutsModal({ open, onClose }) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-surface border border-pending/30 p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-accent">Keyboard Shortcuts</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="rounded border border-pending/30 px-2.5 py-1 text-xs text-pending hover:text-correct"
          >
            Esc
          </button>
        </div>

        <ul className="divide-y divide-pending/15 text-sm">
          {SHORTCUTS.map((item) => (
            <li key={item.keys} className="py-2.5 flex items-center justify-between gap-3">
              <span className="text-correct/90">{item.desc}</span>
              <kbd className="rounded bg-background border border-pending/30 px-2 py-0.5 text-xs font-mono text-accent shrink-0">
                {item.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
