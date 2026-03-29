import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { AppNotification, NotificationType } from '../types';
import { toastEmitter, ToastPayload } from '../lib/toastEmitter';
import { NotificationToastContainer } from '../components/NotificationToast';

interface ToastContextValue {
  addToast: (type: NotificationType, title: string, message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<AppNotification[]>([]);
  const counterRef = useRef(0);

  const addToast = useCallback((type: NotificationType, title: string, message: string) => {
    const id = `toast-${Date.now()}-${++counterRef.current}`;
    const notification: AppNotification = {
      id,
      type,
      title,
      message,
      createdAt: new Date().toISOString(),
      read: false,
    };
    setToasts((prev) => [...prev.slice(-4), notification]); // max 5 toasts
  }, []);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((n) => n.id !== id));
  }, []);

  // Subscribe to module-level emitter (used by apiClient)
  useEffect(() => {
    return toastEmitter.subscribe((payload: ToastPayload) => {
      addToast(payload.type, payload.title, payload.message);
    });
  }, [addToast]);

  return (
    <ToastContext.Provider value={{ addToast }}>
      <NotificationToastContainer notifications={toasts} onDismiss={dismiss} />
      {children}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
