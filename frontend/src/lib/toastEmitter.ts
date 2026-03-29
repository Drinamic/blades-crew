import { NotificationType } from '../types';

export interface ToastPayload {
  type: NotificationType;
  title: string;
  message: string;
}

type Listener = (payload: ToastPayload) => void;

let _listener: Listener | null = null;

export const toastEmitter = {
  emit(payload: ToastPayload) {
    _listener?.(payload);
  },
  subscribe(fn: Listener): () => void {
    _listener = fn;
    return () => {
      if (_listener === fn) _listener = null;
    };
  },
};
