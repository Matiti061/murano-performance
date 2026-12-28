import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  CloudOff,
  Ellipsis,
  HeartPulse,
  HelpCircle,
  House,
  Plus,
  Presentation,
  Settings,
  Trash2,
  UserRound,
  Users,
  Volleyball,
  type LucideIcon,
} from 'lucide-react';
import { Modal } from './Modal';
import { Brand } from './Logo';
import { QuickBoard } from './QuickBoard';
import { useApp, useTeam } from '../data/store';
import { navigate } from '../lib/router';
import { useOnline } from '../lib/hooks';
import { CAT_GROUPS } from '../data/club';
import { NewPlanSheet } from '../screens/plan/NewPlan';
import { GuideDialog } from '../screens/Guide';
import { MyDataDialog } from '../screens/MyData';

export interface Section {
  path: string;
  match: string[];
  icon: LucideIcon;
  label: string;
  cloud?: boolean;
}

/** Secciones principales (pestañas del inicio en escritorio, "Más" en celular). */
export const SECTIONS: Section[] = [
  { path: '', match: ['', 'carpetas', 'mes', 'p'], icon: House, label: 'Planificaciones' },
  { path: 'biblioteca', match: ['biblioteca'], icon: BookOpen, label: 'Biblioteca' },
  { path: 'calendario', match: ['calendario'], icon: CalendarDays, label: 'Calendario' },
  { path: 'plantel', match: ['plantel', 'jugador'], icon: Users, label: 'Plantel' },
  { path: 'asistencia', match: ['asistencia'], icon: ClipboardCheck, label: 'Asistencia' },
  { path: 'wellness', match: ['wellness'], icon: HeartPulse, label: 'Wellness' },
  { path: 'analisis', match: ['analisis'], icon: BarChart3, label: 'Análisis' },
  { path: 'partidos', match: ['partidos'], icon: ClipboardList, label: 'Partidos' },
  { path: 'estadistica', match: ['estadistica'], icon: Volleyball, label: 'Estadística' },
  { path: 'papelera', match: ['papelera'], icon: Trash2, label: 'Papelera' },
];

const ROLE_LABEL: Record<string, string> = {
  owner: 'Administrador',
  admin: 'Administrador',
  kine: 'Kinesiólogo',
  coach: 'Entrenador',
};

export function Shell({ route, children }: { route: string[]; children: ReactNode }) {
  const { backend, account, demo, signOut } = useApp();
  const { category, role, myCats, pending } = useTeam();
  const online = useOnline();
  const [catOpen, setCatOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [meOpen, setMeOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const section = route[0] ?? '';
  const isHome = ['', 'carpetas', 'mes'].includes(section);
  const cloud = backend?.kind === 'cloud';
  const active = (paths: string[]) => paths.includes(section);

  return (
    <div className="app">
      <header className="top no-print">
        <a href="#/" aria-label="Inicio">
          <Brand />
        </a>
        <div className="tools">
          {!isHome && (
            <button type="button" className="tbtn desk" onClick={() => navigate('')}>
              ← Inicio
            </button>
          )}
          <button type="button" className="tbtn" onClick={() => setCatOpen(true)} aria-label={`Categoría: ${category || 'sin categoría'}. Cambiar`}>
            <span className="cat-label">{category || 'Sin categoría'}</span>
            <ChevronDown size={16} aria-hidden />
          </button>
          <button type="button" className="tbtn" onClick={() => setBoardOpen(true)} aria-label="Pizarra" title="Pizarra digital para explicar en el entrenamiento o el partido">
            <Presentation size={16} aria-hidden />
            <span className="tlabel">Pizarra</span>
          </button>
          <button type="button" className="tbtn desk" onClick={() => setGuideOpen(true)} aria-label="Guía de planificación" title="Guía de planificación">
            ?
          </button>
          <span className="who desk" title={account?.email}>
            <span className={`syncdot ${!cloud ? 'local' : online ? '' : 'off'}`} aria-hidden />{' '}
            {demo ? 'Acceso de prueba' : cloud ? `${account?.email ?? ''} · ${ROLE_LABEL[role] ?? ''}` : 'Sin cuenta · este dispositivo'}
          </span>
          <button type="button" className="tbtn desk" onClick={() => navigate('ajustes')} aria-label="Ajustes" title="Ajustes">
            <Settings size={16} aria-hidden />
          </button>
        </div>
      </header>

      {demo && (
        <div className="demobar no-print" role="status">
          <span>
            <b>Club de prueba.</b> Nada es real y se borra al salir.
          </span>
          <button type="button" onClick={() => void signOut()}>
            Salir
          </button>
        </div>
      )}

      <main className="mpage" id="main">
        {!online && cloud && (
          <div className="offline no-print" role="status">
            <CloudOff size={16} aria-hidden /> Sin conexión. Puedes seguir trabajando: los cambios se sincronizan al volver la señal.
          </div>
        )}
        {children}
      </main>

      <nav className="bnav no-print" aria-label="Menú principal">
        <BnItem icon={House} label="Inicio" badge={pending.length} on={active(['', 'carpetas', 'mes', 'p'])} onClick={() => navigate('')} />
        <BnItem icon={BookOpen} label="Biblioteca" on={active(['biblioteca'])} onClick={() => navigate('biblioteca')} />
        <div className="bnf">
          <button type="button" aria-label="Crear: sesión, mensual, partido o evento" disabled={!myCats.length} onClick={() => setNewOpen(true)}>
            <Plus size={24} aria-hidden />
          </button>
          <span>Nueva</span>
        </div>
        <BnItem icon={CalendarDays} label="Calendario" on={active(['calendario'])} onClick={() => navigate('calendario')} />
        <BnItem
          icon={Ellipsis}
          label="Más"
          on={active(['plantel', 'jugador', 'asistencia', 'wellness', 'analisis', 'partidos', 'estadistica', 'papelera', 'ajustes'])}
          onClick={() => setMoreOpen(true)}
        />
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="Más" size="sm">
        <div className="bsh sm">
          {SECTIONS.filter((s) => !['', 'biblioteca', 'calendario'].includes(s.path)).map((s) => (
            <button
              key={s.path}
              type="button"
              onClick={() => {
                setMoreOpen(false);
                navigate(s.path);
              }}
            >
              <s.icon size={26} aria-hidden />
              <div>
                <b>{s.label}</b>
              </div>
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              setGuideOpen(true);
            }}
          >
            <HelpCircle size={26} aria-hidden />
            <div>
              <b>Guía de planificación</b>
            </div>
          </button>
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              setMeOpen(true);
            }}
          >
            <UserRound size={26} aria-hidden />
            <div>
              <b>Mis datos</b>
            </div>
          </button>
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              navigate('ajustes');
            }}
          >
            <Settings size={26} aria-hidden />
            <div>
              <b>Ajustes y club</b>
              <span>{demo ? 'Acceso de prueba' : cloud ? account?.email : 'Sin cuenta · este dispositivo'}</span>
            </div>
          </button>
        </div>
      </Modal>

      <CategoryPicker open={catOpen} onClose={() => setCatOpen(false)} />
      <NewPlanSheet open={newOpen} onClose={() => setNewOpen(false)} />
      <GuideDialog open={guideOpen} onClose={() => setGuideOpen(false)} />
      <MyDataDialog open={meOpen} onClose={() => setMeOpen(false)} />
      {boardOpen && <QuickBoard onClose={() => setBoardOpen(false)} />}
    </div>
  );
}

function BnItem({ icon: Icon, label, on, badge, onClick }: { icon: LucideIcon; label: string; on: boolean; badge?: number; onClick: () => void }) {
  return (
    <button type="button" className={`bn ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined} onClick={onClick}>
      <Icon size={26} strokeWidth={1.6} aria-hidden />
      {label}
      {Boolean(badge) && (
        <i className="bn-badge" aria-label={`${badge} ${badge === 1 ? 'pendiente' : 'pendientes'}`}>
          {badge}
        </i>
      )}
    </button>
  );
}

/** Elegir la categoría activa (y, si hay más de uno, el club). */
export function CategoryPicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { teams, selectTeam, backend } = useApp();
  const local = backend?.kind === 'local';
  const { team, myCats, category, setCategory } = useTeam();
  const grouped = CAT_GROUPS.map(([g, list]) => [g, list.filter((c) => myCats.includes(c))] as const).filter(([, l]) => l.length);
  const others = myCats.filter((c) => !CAT_GROUPS.some(([, l]) => l.includes(c)));
  if (others.length) grouped.push(['Otras', others]);

  return (
    <Modal open={open} onClose={onClose} title="Categoría" size="sm">
      {myCats.length === 0 ? (
        <p className="hint">
          Todavía no tienes categorías asignadas. Pídele al supervisor del club que te las asigne en Ajustes → Entrenadores.
        </p>
      ) : (
        <div className="stack">
          {grouped.map(([g, list]) => (
            <div key={g}>
              <p className="subhead" style={{ margin: '0 0 6px' }}>
                {g}
              </p>
              <div className="menu-list">
                {list.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`menu-item ${c === category ? 'is-active' : ''}`}
                    onClick={() => {
                      setCategory(c);
                      onClose();
                    }}
                  >
                    <span className="menu-item-text">
                      <strong>{c}</strong>
                    </span>
                    {c === category && <Check size={18} aria-label="Categoría activa" />}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      {(teams.length > 1 || local) && (
        <div style={{ marginTop: 16 }}>
          <p className="subhead" style={{ margin: '0 0 6px' }}>
            Club
          </p>
          <div className="menu-list">
            {teams.map((tm) => (
              <button
                key={tm.id}
                type="button"
                className={`menu-item ${tm.id === team.id ? 'is-active' : ''}`}
                onClick={() => {
                  selectTeam(tm.id);
                  onClose();
                  navigate('', { replace: true });
                }}
              >
                <CalendarRange size={18} aria-hidden />
                <span className="menu-item-text">
                  <strong>{tm.name}</strong>
                  <small>{tm.categories.length} categorías</small>
                </span>
                {tm.id === team.id && <Check size={18} aria-label="Club actual" />}
              </button>
            ))}
            {local && (
              <button
                type="button"
                className="menu-item"
                onClick={() => {
                  onClose();
                  navigate('equipos');
                }}
              >
                <Plus size={18} aria-hidden />
                <span className="menu-item-text">
                  <strong>Otro club</strong>
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
