import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import {
  AlertCircle, CheckCircle2, Info, AlertTriangle, X, Check
} from "lucide-react";

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const [confirmation, setConfirmation] = useState(null);
  const resolver = useRef(null);
  const nextId = useRef(0);

  const dismiss = useCallback((id) => {
    setNotifications((items) => items.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((message, type = "info", title) => {
    const id = ++nextId.current;
    const titles = {
      success: "Operação concluída",
      error: "Ocorreu um problema",
      warning: "Atenção",
      info: "Informação",
    };

    setNotifications((items) => [
      ...items,
      {
        id,
        message: String(message || ""),
        type,
        title: title || titles[type] || titles.info,
      },
    ]);

    window.setTimeout(() => dismiss(id), 4800);
  }, [dismiss]);

  const showSuccess = useCallback(
    (message, title) => notify(message, "success", title), [notify]
  );
  const showError = useCallback(
    (message, title) => notify(message, "error", title), [notify]
  );
  const showWarning = useCallback(
    (message, title) => notify(message, "warning", title), [notify]
  );
  const showInfo = useCallback(
    (message, title) => notify(message, "info", title), [notify]
  );

  const showConfirm = useCallback((title, message, confirmLabel = "Confirmar") => {
    return new Promise((resolve) => {
      resolver.current = resolve;
      setConfirmation({ title, message, confirmLabel });
    });
  }, []);

  const resolveConfirm = (accepted) => {
    setConfirmation(null);
    if (resolver.current) {
      resolver.current(accepted);
      resolver.current = null;
    }
  };

  const icons = {
    success: CheckCircle2,
    error: AlertCircle,
    warning: AlertTriangle,
    info: Info,
  };

  const styles = {
    success: {
      icon: "text-emerald-600",
      border: "border-emerald-100",
      bg: "bg-emerald-50",
    },
    error: {
      icon: "text-rose-600",
      border: "border-rose-100",
      bg: "bg-rose-50",
    },
    warning: {
      icon: "text-amber-600",
      border: "border-amber-100",
      bg: "bg-amber-50",
    },
    info: {
      icon: "text-sky-600",
      border: "border-sky-100",
      bg: "bg-sky-50",
    },
  };

  return (
    <NotificationContext.Provider
      value={{ showSuccess, showError, showWarning, showInfo, showConfirm }}
    >
      {children}

      <div className="fixed top-5 right-5 z-[120] flex w-[calc(100%-2.5rem)] max-w-sm flex-col gap-3 pointer-events-none">
        {notifications.map((item) => {
          const Icon = icons[item.type] || Info;
          const style = styles[item.type] || styles.info;

          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-2xl border ${style.border} bg-white/95 p-4 shadow-[0_14px_45px_rgba(15,23,42,0.16)] backdrop-blur animate-in slide-in-from-top-2 fade-in duration-200`}
            >
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${style.bg}`}>
                <Icon size={21} className={style.icon} />
              </div>

              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-sm font-bold text-slate-800">{item.title}</p>
                <p className="mt-1 whitespace-pre-line break-words text-sm leading-5 text-slate-600">
                  {item.message}
                </p>
              </div>

              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Fechar notificação"
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={17} />
              </button>
            </div>
          );
        })}
      </div>

      {confirmation && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) resolveConfirm(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="global-confirm-title"
            className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-[#F8FAFC] shadow-[0_25px_80px_rgba(2,6,23,0.3)] animate-in zoom-in-95 fade-in duration-200"
          >
            <div className="p-6 sm:p-7">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <AlertTriangle size={27} />
              </div>

              <h2 id="global-confirm-title" className="text-xl font-bold tracking-tight text-slate-900">
                {confirmation.title}
              </h2>

              <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">
                {confirmation.message}
              </p>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-white/80 px-6 py-4 sm:flex-row sm:justify-end sm:px-7">
              <button
                type="button"
                onClick={() => resolveConfirm(false)}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={() => resolveConfirm(true)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus:ring-4 focus:ring-rose-200"
              >
                <Check size={16} />
                {confirmation.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);

  if (!context) {
    throw new Error("useNotifications deve ser usado dentro de NotificationProvider.");
  }

  return context;
}
