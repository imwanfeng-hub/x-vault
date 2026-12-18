import { CheckCircle2, AlertTriangle, Info, X, XCircle } from 'lucide-react';
import type { ToastItem } from '../types/bookmark';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2">
      {toasts.map((toast) => {
        const icon =
          toast.variant === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : toast.variant === 'warning' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          ) : toast.variant === 'error' ? (
            <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-indigo-400" />
          );

        const borderClass =
          toast.variant === 'success'
            ? 'border-emerald-500/30'
            : toast.variant === 'warning'
              ? 'border-amber-500/30'
              : toast.variant === 'error'
                ? 'border-rose-500/30'
                : 'border-white/10';

        return (
          <div
            key={toast.id}
            className={`vault-glass flex items-start gap-2.5 rounded-xl border ${borderClass} px-3.5 py-2.5 shadow-2xl transition-all`}
          >
            <div className="mt-0.5">{icon}</div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-zinc-100">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded p-0.5 text-zinc-500 hover:bg-white/5 hover:text-zinc-300"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
