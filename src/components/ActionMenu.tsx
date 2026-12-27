import { MoreVertical, type LucideIcon } from 'lucide-react';
import { Modal } from './Modal';

export interface MenuItem {
  icon: LucideIcon;
  title: string;
  text: string;
  danger?: boolean;
  run: () => void;
}
export interface Menu {
  title: string;
  items: MenuItem[];
}

/** Botón ⋮ de una fila o tarjeta. */
export function MenuButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="prow-menu" onClick={onClick} aria-haspopup="dialog" aria-label={`Opciones de ${label}`}>
      <MoreVertical size={20} aria-hidden />
    </button>
  );
}

/** Opciones que abre el botón ⋮. */
export function ActionMenu({ menu, onClose }: { menu: Menu | null; onClose: () => void }) {
  return (
    <Modal open={Boolean(menu)} onClose={onClose} title={menu?.title ?? ''} size="sm">
      <div className="bsh sm">
        {menu?.items.map(({ icon: Icon, title, text, danger, run }) => (
          <button
            key={title}
            type="button"
            className={danger ? 'is-bad' : undefined}
            onClick={() => {
              onClose();
              run();
            }}
          >
            <Icon size={24} aria-hidden />
            <div>
              <b>{title}</b>
              <span>{text}</span>
            </div>
          </button>
        ))}
      </div>
    </Modal>
  );
}
