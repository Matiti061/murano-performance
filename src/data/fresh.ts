import type { PlanDoc } from './types';

// Sesión recién abierta en la que todavía no se escribe nada. No se guarda en el club hasta
// el primer cambio, así un toque por error no deja sesiones vacías en el calendario.
// Queda anotada en la pestaña por si se recarga la página.
const KEY = 'mv.fresh';
interface Fresh {
  team: string;
  doc: PlanDoc;
}
let current: Fresh | null | undefined;

function read(): Fresh | null {
  if (current === undefined) {
    try {
      current = JSON.parse(sessionStorage.getItem(KEY) || 'null') as Fresh | null;
    } catch {
      current = null;
    }
  }
  return current ?? null;
}

function write(v: Fresh | null) {
  current = v;
  try {
    if (v) sessionStorage.setItem(KEY, JSON.stringify(v));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Sin espacio en la pestaña: solo se pierde si se recarga la página
  }
}

export const setFresh = (team: string, doc: PlanDoc) => write({ team, doc });
export function freshDoc(team: string, category: string, id: string): PlanDoc | undefined {
  const f = read();
  return f && f.team === team && f.doc.id === id && f.doc.category === category ? f.doc : undefined;
}
export function dropFresh(id: string) {
  if (read()?.doc.id === id) write(null);
}
