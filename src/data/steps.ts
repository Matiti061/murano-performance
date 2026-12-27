import { addDaysD, blockRows, isoDate, KINE, repeatDate, rowLabel, sessionBlocks } from './club';
import type { Drawing, PlanDoc } from './types';

export interface Step {
  /** Bloque y nombre: si se quita o cambia el ejercicio, el siguiente no hereda su tiempo. */
  id: string;
  label: string;
  title: string;
  lines: string[];
  min: number;
  drawing?: Drawing;
}

/** Lo que se hace en la cancha, en orden: los ejercicios de la sesión que tienen algo escrito, minutos o dibujo. */
export function trainSteps(doc: PlanDoc): Step[] {
  const val = (k: string) => (doc.cells[k] ?? '').trim();
  const ids = [...sessionBlocks(doc).flatMap((s) => s.items.map((r) => r[0])), ...KINE.flatMap((k) => blockRows(doc, k[0])), 'rec'];
  return ids.flatMap((id) => {
    const text = val(`${id}|t`);
    const min = Math.max(0, parseInt(val(`${id}|m`), 10) || 0);
    const drawing = doc.draw[id]?.shapes.length ? doc.draw[id] : undefined;
    if (!text && !min && !drawing) return [];
    const label = id === 'rec' ? 'Recuperación' : rowLabel(id);
    const [first, ...rest] = text.split('\n').map((l) => l.trim()).filter(Boolean);
    // La primera línea es el nombre del ejercicio, salvo que sea una explicación larga
    const named = Boolean(first) && first.length <= 80;
    return [{ id: `${id}|${named ? first : ''}`, label, title: named ? first : label, lines: named ? rest : first ? [first, ...rest] : [], min, drawing }];
  });
}

/** Cuándo se repetiría la sesión y cómo se llama el botón. Null si no tiene nada que repetir. */
export function repeatInfo(doc: PlanDoc, today: string): { date: string; label: string; title: string } | null {
  if (doc.kind !== 'session' || doc.tpl || !trainSteps(doc).length) return null;
  const date = repeatDate(doc, today);
  if (!date) return null;
  const label = new Date(`${date}T00:00`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  const late = doc.date && isoDate(addDaysD(new Date(`${doc.date}T00:00`), 7)) !== date;
  return { date, label, title: late ? 'Repetir esta sesión' : 'Repetir la próxima semana' };
}
