import { hasContent, monthLabel } from '../data/club';
import type { PlanDoc } from '../data/types';

/** La planificación con todo lo que cuelga de ella: el mes con sus semanas y sesiones, o la semana con sus sesiones. */
export function withChildren(doc: PlanDoc, docs: PlanDoc[]): PlanDoc[] {
  const kids = docs.filter(
    (p) =>
      p.id !== doc.id &&
      !p.trash &&
      !p.tpl &&
      p.category === doc.category &&
      p.month === doc.month &&
      hasContent(p) &&
      (p.kind === 'session' || (doc.kind === 'month' && p.kind === 'week')) &&
      (doc.kind === 'month' || p.week === doc.week),
  );
  const pos = (p: PlanDoc) => p.week * 10 + (p.kind === 'week' ? 0 : p.day + 1);
  return [doc, ...kids.sort((a, b) => pos(a) - pos(b))];
}

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Crea el PDF y lo descarga. En iPhone y iPad abre el menú para guardarlo o enviarlo. */
export async function downloadPlans(docs: PlanDoc[], teamName: string, complete = false) {
  const d = docs[0];
  const what = complete ? (d.kind === 'month' ? `${monthLabel(d.month)} completo` : `Semana ${d.week} de ${monthLabel(d.month)} completa`) : d.name || 'Planificación';
  const title = what.includes(d.category) ? what : `${d.category} · ${what}`;
  const { buildPlanPdf } = await import('./planPdf');
  const blob = await buildPlanPdf(docs, teamName, title);
  const name = `${title.replace(/ · /g, ' - ').replace(/[\\/:*?"<>|\n]+/g, ' ').trim().slice(0, 100)}.pdf`;
  if (isIOS()) {
    const file = new File([blob], name, { type: 'application/pdf' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
