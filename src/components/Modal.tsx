import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button, IconButton } from './ui';
import { useI18n } from '../lib/i18n';
import { useOverlay } from '../lib/overlay';

let openCount = 0;

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Diálogo accesible. En pantallas chicas se muestra como hoja inferior.
 * Cierra con Escape, con el botón "atrás" o tocando el fondo; atrapa el foco mientras está abierto.
 * Con `guard`, si ya se escribió algo pregunta antes de cerrarse por esas vías: `auto` lo detecta
 * sola y un booleano lo decide quien la usa.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
  className = '',
  guard = false,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'full';
  className?: string;
  guard?: boolean | 'auto';
}) {
  const { t } = useI18n();
  const panelRef = useRef<HTMLDivElement>(null);
  const typed = useRef(false);
  const [asking, setAsking] = useState(false);
  const tryClose = () => {
    if (guard === 'auto' ? typed.current : guard) setAsking(true);
    else onClose();
  };
  const onCloseRef = useRef(tryClose);
  onCloseRef.current = tryClose;
  const isTop = useRef(useOverlay(open, tryClose));

  useEffect(() => {
    if (!open) return;
    typed.current = false;
    setAsking(false);
    const previous = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>('[autofocus]') ?? panel?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    openCount++;
    document.body.classList.add('modal-open');

    const onKey = (e: KeyboardEvent) => {
      if (!isTop.current()) return; // hay otra ventana encima
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
      if (e.key === 'Tab' && panel) {
        const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (!items.length) return;
        const firstEl = items[0];
        const lastEl = items[items.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      openCount--;
      if (openCount <= 0) {
        openCount = 0;
        document.body.classList.remove('modal-open');
      }
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) tryClose();
      }}
    >
      <div ref={panelRef} className={`modal modal-${size} ${className}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
        <div className="modal-head">
          <h2>{title}</h2>
          <IconButton icon={X} label={t('common.close')} onClick={tryClose} />
        </div>
        <div
          className="modal-body"
          onInput={(e: FormEvent) => {
            if ((e.target as HTMLInputElement).type !== 'search') typed.current = true;
          }}
        >
          {children}
        </div>
        {asking ? (
          <div className="modal-foot ask" role="alertdialog" aria-label="Cerrar sin guardar">
            <p>¿Cerrar sin guardar lo que escribiste?</p>
            <Button variant="danger" onClick={onClose}>
              Cerrar sin guardar
            </Button>
            <Button variant="primary" onClick={() => setAsking(false)}>
              Seguir escribiendo
            </Button>
          </div>
        ) : (
          footer && <div className="modal-foot">{footer}</div>
        )}
      </div>
    </div>,
    document.body,
  );
}
