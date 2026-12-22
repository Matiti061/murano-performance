import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './ui';
import { useI18n } from '../lib/i18n';

type ToastKind = 'success' | 'error' | 'info';
interface Toast {
  id: number;
  kind: ToastKind;
  text: string;
  action?: { label: string; run: () => void };
}

interface ConfirmOptions {
  title: string;
  text?: string;
  confirmLabel?: string;
  danger?: boolean;
}

interface FeedbackCtx {
  toast(text: string, kind?: ToastKind, action?: Toast['action']): void;
  confirm(opts: ConfirmOptions): Promise<boolean>;
}

const Ctx = createContext<FeedbackCtx | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmState, setConfirmState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const nextId = useRef(1);

  const toast = useCallback((text: string, kind: ToastKind = 'success', action?: Toast['action']) => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-2), { id, kind, text, action }]);
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), action ? 6000 : 3500);
  }, []);

  const confirm = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setConfirmState({ ...opts, resolve })),
    [],
  );

  const close = (v: boolean) => {
    confirmState?.resolve(v);
    setConfirmState(null);
  };

  const icons = { success: CheckCircle2, error: AlertTriangle, info: Info };

  return (
    <Ctx.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts" aria-live="polite" aria-atomic="false">
        {toasts.map((x) => {
          const Icon = icons[x.kind];
          return (
            <div key={x.id} className={`toast toast-${x.kind}`} role={x.kind === 'error' ? 'alert' : 'status'}>
              <Icon size={18} aria-hidden />
              <span>{x.text}</span>
              {x.action && (
                <button
                  type="button"
                  className="toast-action"
                  onClick={() => {
                    x.action!.run();
                    setToasts((list) => list.filter((y) => y.id !== x.id));
                  }}
                >
                  {x.action.label}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <Modal
        open={confirmState !== null}
        onClose={() => close(false)}
        title={confirmState?.title ?? ''}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => close(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant={confirmState?.danger ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus>
              {confirmState?.confirmLabel ?? t('common.confirm')}
            </Button>
          </>
        }
      >
        {confirmState?.text && <p className="muted">{confirmState.text}</p>}
      </Modal>
    </Ctx.Provider>
  );
}

export function useFeedback(): FeedbackCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useFeedback fuera de FeedbackProvider');
  return ctx;
}
