import { useContext } from 'react';
import { ToastContext } from '../context/contextInstances';

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return { showToast: () => {} };
  }
  return ctx;
}
