import { hasContent, monthLabel } from '../data/club';
import type { PlanDoc, Player } from '../data/types';
import { isIOS, saveFile } from './saveFile';

/** La mensual con sus sesiones, en orden. */
export function withChildren(doc: PlanDoc, docs: PlanDoc[]): PlanDoc[] {
  const kids = docs.filter(
    (p) =>
      p.id !== doc.id &&
      !p.trash &&
      !p.tpl &&
      p.category === doc.category &&
      p.month === doc.month &&
      p.kind === 'session' &&
      hasContent(p),
  );
  const pos = (p: PlanDoc) => p.week * 10 + p.day;
  return [doc, ...kids.sort((a, b) => pos(a) - pos(b))];
}

/** Plan de juego en PDF, con los titulares por nombre. */
export async function downloadMatch(d: PlanDoc, players: Player[], teamName: string) {
  const title = `Plan de juego · ${d.name} · ${d.category}`;
  const { buildMatchPdf } = await import('./matchPdf');
  await saveFile(await buildMatchPdf(d, players, teamName, title), title, 'pdf', isIOS());
}

/** Crea el PDF y lo descarga. En iPhone y iPad abre el menú para guardarlo o enviarlo. */
export async function downloadPlans(docs: PlanDoc[], teamName: string, complete = false) {
  const d = docs[0];
  const what = complete ? `${monthLabel(d.month)} completo` : d.name || 'Planificación';
  const title = what.includes(d.category) ? what : `${d.category} · ${what}`;
  const { buildPlanPdf } = await import('./planPdf');
  const blob = await buildPlanPdf(docs, teamName, title);
  await saveFile(blob, title, 'pdf', isIOS());
}
