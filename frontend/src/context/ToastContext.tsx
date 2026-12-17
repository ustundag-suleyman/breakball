import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertIcon, CheckIcon } from '../components/Icons.tsx';

export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  pushToast: (message: string, tone?: ToastTone) => void;
  setInMatchPosition: (inMatch: boolean) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [inMatch, setInMatch] = useState(false);
  const nextIdRef = useRef(1);

  const pushToast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = nextIdRef.current++;
    const duration = tone === 'warning' || tone === 'danger' ? 4500 : 3000;

    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);

    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, duration);
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({ pushToast, setInMatchPosition: setInMatch }),
    [pushToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className={`toast-container${inMatch ? ' in-match' : ''}`}
        aria-live="polite"
        aria-atomic="false"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast-item toast-${toast.tone}`}
            role={toast.tone === 'danger' ? 'alert' : 'status'}
          >
            {toast.tone === 'success' ? (
              <CheckIcon style={{ color: 'var(--status-success)', flexShrink: 0 }} />
            ) : (
              <AlertIcon
                style={{
                  color:
                    toast.tone === 'danger'
                      ? 'var(--status-danger)'
                      : toast.tone === 'warning'
                        ? 'var(--status-warning)'
                        : 'var(--status-info)',
                  flexShrink: 0,
                }}
              />
            )}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
}
