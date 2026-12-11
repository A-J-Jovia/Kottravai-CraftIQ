import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext({
  addToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

const VARIANT_STYLES = {
  success: {
    wrap: 'border-emerald-200 bg-white text-gray-900',
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />,
    accent: 'border-l-4 border-l-emerald-700',
  },
  warning: {
    wrap: 'border-amber-200 bg-white text-gray-900',
    icon: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />,
    accent: 'border-l-4 border-l-amber-600',
  },
  error: {
    wrap: 'border-red-200 bg-white text-gray-900',
    icon: <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />,
    accent: 'border-l-4 border-l-red-600',
  },
  info: {
    wrap: 'border-stone-200 bg-white text-gray-900',
    icon: <Info className="h-4 w-4 shrink-0 text-gray-700" />,
    accent: 'border-l-4 border-l-gray-700',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (titleOrObj, maybeVariant = 'success', maybeDuration = 3800) => {
      const payload =
        typeof titleOrObj === 'string'
          ? { title: titleOrObj, message: '', variant: maybeVariant, duration: maybeDuration }
          : {
              title: titleOrObj?.title || 'Notice',
              message: titleOrObj?.message || '',
              variant: titleOrObj?.variant || 'success',
              duration: titleOrObj?.duration ?? 3800,
            };

      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, ...payload }]);
      if (payload.duration > 0) {
        setTimeout(() => removeToast(id), payload.duration);
      }
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((t) => {
          const style = VARIANT_STYLES[t.variant] || VARIANT_STYLES.info;
          return (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-xl border p-3.5 shadow-lg transition-all duration-150 ${style.wrap} ${style.accent}`}
            >
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5">{style.icon}</div>
                <div className="min-w-0 flex-1 text-sm">
                  <div className="font-semibold text-gray-900">{t.title}</div>
                  {t.message && <p className="mt-0.5 text-xs text-gray-600">{t.message}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => removeToast(t.id)}
                  className="rounded p-0.5 text-gray-400 hover:text-gray-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
