import React from 'react';
import { Undo2 } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'default' | 'ok' | 'danger';
  undoLabel?: string;
  onUndo?: () => void;
}

interface ToastBarProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const ToastBar: React.FC<ToastBarProps> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const bg =
    toast.tone === 'ok'
      ? 'var(--ok)'
      : toast.tone === 'danger'
      ? 'var(--danger)'
      : 'var(--ink)';

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-[120] max-w-[calc(100vw-2rem)] animate-modal-in"
      style={{ bottom: 'calc(5rem + env(safe-area-inset-bottom))' }}
      role="status"
      aria-live="polite"
    >
      <div
        className="flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium shadow-lg"
        style={{
          backgroundColor: bg,
          color: 'var(--bg)',
        }}
      >
        <span className="truncate">{toast.text}</span>
        {toast.onUndo && toast.undoLabel && (
          <button
            type="button"
            onClick={() => {
              toast.onUndo?.();
              onDismiss();
            }}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold underline underline-offset-2 shrink-0"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{toast.undoLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
};
