import React, { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext({
  addToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

const VARIANT_STYLES = {
  success: {
    wrap: 'border-emerald-600/30 bg-emerald-950 text-emerald-50',
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />,
    bar: 'bg-emerald-400',
  },
  warning: {
    wrap: 'border-amber-500/40 bg-amber-950 text-amber-50',
    icon: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />,
    bar: 'bg-amber-400',
  },
  info: {
    wrap: 'border-stone-700/40 bg-bark-900 text-cream-50',
    icon: <Info className="h-4 w-4 shrink-0 text-terracotta-400" />,
    bar: 'bg-terracotta-400',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ title, message = '', variant = 'success', duration = 4200 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, message, variant, duration }]);
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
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
        <AnimatePresence>
          {toasts.map((t) => {
            const style = VARIANT_STYLES[t.variant] || VARIANT_STYLES.info;
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 18, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 40, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                className={`pointer-events-auto relative overflow-hidden rounded-2xl border p-3.5 shadow-xl ${style.wrap}`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5">{style.icon}</div>
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="font-bold">{t.title}</div>
                    {t.message && <p className="mt-0.5 text-[11px] opacity-85">{t.message}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeToast(t.id)}
                    className="rounded p-0.5 opacity-70 hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {t.duration > 0 && (
                  <motion.div
                    initial={{ width: '100%' }}
                    animate={{ width: '0%' }}
                    transition={{ duration: t.duration / 1000, ease: 'linear' }}
                    className={`absolute bottom-0 left-0 h-0.5 ${style.bar}`}
                  />
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
