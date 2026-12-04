import React from 'react';

export interface ToastItem {
  id: number;
  title: string;
  message: string;
  type: 'success' | 'danger';
}

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export const ToastStack: React.FC<ToastStackProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast ${toast.type === 'danger' ? 'toast--danger' : ''}`}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke={toast.type === 'danger' ? '#B91C1C' : '#059669'}
            strokeWidth="2"
            style={{ flexShrink: 0, marginTop: 2 }}
          >
            {toast.type === 'danger' ? (
              <>
                <circle cx="12" cy="12" r="10" />
                <path d="m15 9-6 6M9 9l6 6" />
              </>
            ) : (
              <>
                <circle cx="12" cy="12" r="10" />
                <path d="m9 12 2 2 4-4" />
              </>
            )}
          </svg>
          <div style={{ flex: 1 }}>
            <div className="t-emphasis">{toast.title}</div>
            <div className="t-caption text-secondary">{toast.message}</div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon btn-sm"
            onClick={() => onDismiss(toast.id)}
            aria-label="بستن اعلان"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
};
