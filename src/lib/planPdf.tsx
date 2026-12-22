// Arma las planificaciones como archivo PDF, en el mismo dispositivo y sin conexión.
// Se carga solo cuando alguien descarga, para no hacer más pesada la app.

import { jsPDF } from 'jspdf';
import autoTable, { type CellDef, type RowInput } from 'jspdf-autotable';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { CourtThumb } from '../components/Court';
import {
  ANN,
  availMin,
  cap,
  dateOf,
  dayMins,
  DAYS7,
  dShortDay,
  EV_CUM,
  fmtMin,
  KINE,
  MESES,
  monthLabel,
  MONTHLY,
  monthWeeks,
  planSections,
  sessionSections,
  weekRange,
  WEEKLY,
  type SecClass,
} from '../data/club';
import type { DocKind, Drawing, PlanDoc } from '../data/types';

type RGB = [number, number, number];
const NAVY: RGB = [11, 31, 58];
const GREY: RGB = [90, 104, 120];
const LINE: RGB = [205, 214, 224];
const SEC: Record<SecClass, RGB> = {
  'sec-tec': [10, 111, 176],
  'sec-tac': [29, 122, 90],
  'sec-fis': [194, 86, 26],
  'sec-gru': [79, 74, 160],
  'sec-com': [168, 50, 58],
  'sec-kin': [15, 138, 157],
};
const TITLE: Record<DocKind, string> = { year: 'Plan anual', month: 'Planificación mensual', week: 'Planificación semanal', session: 'Sesión de entrenamiento' };
const M = 10;

/** Las letras del PDF no incluyen flechas ni emojis: se reemplazan o se quitan. */
const SPECIAL = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const SWAP: Record<string, string> = { '→': '->', '←': '<-', '↔': '<->', '⇒': '=>', '≥': '>=', '≤': '<=', '−': '-', '✓': 'Sí', '✔': 'Sí', '●': '•', '▪': '•', '\t': ' ', '\u202f': ' ', '\u2009': ' ' };
export function pdfText(s: string) {
  return [...s.normalize('NFC').replace(/\r\n?/g, '\n')]
    .map((c) => SWAP[c] ?? (c === '\n' || (c >= ' ' && c <= '~') || (c >= '\u00a0' && c <= '\u00ff') || SPECIAL.includes(c) ? c : ''))
    .join('')
    .trim();
}

async function toImage(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

/** Dibujo de la cancha como imagen. */
async function courtImage(drawing: Drawing) {
  const box = document.createElement('div');
  const root = createRoot(box);
  flushSync(() => root.render(<CourtThumb drawing={drawing} label="" />));
  const svg = box.querySelector('svg')!;
  const [, , vw, vh] = svg.getAttribute('viewBox')!.split(' ').map(Number);
  const w = 520;
  const h = Math.round((w * vh) / vw);
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));
  const xml = new XMLSerializer().serializeToString(svg);
  root.unmount();
  const img = await toImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')!.drawImage(img, 0, 0, w, h);
  return { data: c.toDataURL('image/jpeg', 0.9), ratio: h / w };
}

const secRow = (t: string, c: SecClass, span: number): RowInput => [
  { content: pdfText(t), colSpan: span, styles: { fillColor: SEC[c], textColor: 255, fontStyle: 'bold' } },
];
const lab = (t: string): CellDef => ({ content: pdfText(t), styles: { fontStyle: 'bold', fillColor: [238, 243, 248] } });

interface Table {
  head: string[];
  body: RowInput[];
  widths: Record<number, number>;
  images?: Map<string, { data: string; ratio: number }>;
}

function monthTable(d: PlanDoc): Table {
  const weeks = monthWeeks(d.month);
  const cols = weeks.length ? weeks.map((_, i) => i) : [0, 1, 2, 3];
  const v = (id: string, j: number) => (d.cells[`${id}_${j}`] ?? '').trim();
  const has = (id: string) => cols.some((j) => v(id, j));
  return grid(d, MONTHLY, ['Semana del mes', ...cols.map((j) => `Semana ${j + 1}${weeks[j] ? `\n${weekRange(weeks[j])}` : ''}`)], cols, v, has);
}

function weekTable(d: PlanDoc): Table {
  const v = (id: string, j: number) => (d.cells[`${id}_${j}`] ?? '').trim();
  const all = [0, 1, 2, 3, 4, 5, 6];
  const ids = WEEKLY.flatMap((s) => s.r.map((r) => r[0]));
  const used = all.filter((j) => ids.some((id) => v(id, j)));
  const cols = used.length ? used : all;
  const has = (id: string) => cols.some((j) => v(id, j));
  const head = cols.map((j) => {
    const dd = dateOf(d.month, d.week, j);
    return `${DAYS7[j]}${dd ? `\n${dShortDay(dd)}` : ''}`;
  });
  return grid(d, WEEKLY, ['Día', ...head], cols, v, has);
}

function grid(d: PlanDoc, list: typeof MONTHLY, head: string[], cols: number[], v: (id: string, j: number) => string, has: (id: string) => boolean): Table {
  const body: RowInput[] = [];
  for (const s of planSections(list, d.category, has)) {
    const rows = s.r.filter((r) => has(r[0]));
    if (!rows.length) continue;
    body.push(secRow(s.t, s.c, cols.length + 1));
    rows.forEach((r) => body.push([lab(r[1]), ...cols.map((j) => pdfText(v(r[0], j)))]));
  }
  // Todas las columnas del mismo ancho (hoja horizontal de 297 mm)
  const w = (297 - 2 * M - 36) / cols.length;
  return { head, body, widths: { 0: 36, ...Object.fromEntries(cols.map((_, i) => [i + 1, w])) } };
}

/** El año va con un mes por fila: así los textos largos se leen bien. */
function yearTable(d: PlanDoc): Table {
  const body: RowInput[] = [];
  for (let m = 0; m < 12; m++) {
    const cells = ANN.map(([id]) => {
      const list = id === 'tec' || id === 'tac' ? (d.annualObj?.[m]?.[id] ?? []).map((x) => `• ${x}`).join('\n') : '';
      return pdfText(list || (d.cells[`${id}_${m}`] ?? ''));
    });
    if (cells.some(Boolean)) body.push([lab(cap(MESES[m])), ...cells]);
  }
  return { head: ['Mes', ...ANN.map((a) => a[1])], body, widths: { 0: 24 } };
}

async function sessionTable(d: PlanDoc): Promise<Table> {
  const v = (k: string) => (d.cells[k] ?? '').trim();
  const has = (id: string) => Boolean(v(`${id}|m`) || v(`${id}|t`) || d.draw[id]?.shapes.length);
  const secs: { t: string; c: SecClass; rows: [string, string][] }[] = [
    ...sessionSections(d.category, has),
    { t: 'Kinesiología · prevención de lesiones', c: 'sec-kin', rows: KINE.map((k) => [k[0], k[1]]) },
  ];
  const images = new Map<string, { data: string; ratio: number }>();
  for (const id of secs.flatMap((s) => s.rows.map((r) => r[0]))) if (d.draw[id]?.shapes.length) images.set(id, await courtImage(d.draw[id]));
  const drawn = images.size > 0;
  const body: RowInput[] = [];
  for (const s of secs) {
    const rows = s.rows.filter((r) => has(r[0]));
    if (!rows.length) continue;
    body.push(secRow(s.t, s.c, drawn ? 4 : 3));
    for (const r of rows) {
      const img = images.get(r[0]);
      const row: CellDef[] = [lab(r[1]), { content: v(`${r[0]}|m`) ? `${pdfText(v(`${r[0]}|m`))} min` : '', styles: { halign: 'center' } }];
      if (img) row.push({ content: pdfText(v(`${r[0]}|t`)) }, { content: '', id: r[0], styles: { minCellHeight: IMG_W * img.ratio + 3 } } as CellDef);
      else row.push({ content: pdfText(v(`${r[0]}|t`)), colSpan: drawn ? 2 : 1 });
      body.push(row);
    }
  }
  if (v('rec|t')) body.push([lab('Recuperación'), { content: pdfText(v('rec|t')), colSpan: drawn ? 3 : 2 }]);
  const w: Record<number, number> = { 0: 38, 1: 17 };
  if (drawn) w[3] = IMG_W + 3;
  return { head: ['Bloque', 'Tiempo', 'Ejercicio', ...(drawn ? ['Dibujo'] : [])], body, widths: w, images };
}
const IMG_W = 30;

function when(d: PlanDoc) {
  if (d.tpl) return 'Plantilla';
  if (d.kind === 'year') return d.year;
  if (d.kind === 'month') return monthLabel(d.month);
  const wk = monthWeeks(d.month)[d.week - 1];
  if (d.kind === 'week') return `Semana ${d.week}${wk ? ` · ${weekRange(wk)}` : ''} · ${monthLabel(d.month)}`;
  return d.date ? cap(new Date(`${d.date}T00:00`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) : `${DAYS7[d.day] ?? ''} · Semana ${d.week}`;
}

async function addPlan(pdf: jsPDF, d: PlanDoc, teamName: string, logo: HTMLImageElement | null) {
  const W = pdf.internal.pageSize.getWidth();
  const inner = W - 2 * M;
  // Encabezado
  if (logo) {
    const h = 12;
    const w = Math.min(50, (h * logo.naturalWidth) / logo.naturalHeight);
    pdf.addImage(logo, 'PNG', W - M - w, M - 1, w, (w * logo.naturalHeight) / logo.naturalWidth, 'logo', 'FAST');
  }
  pdf.setTextColor(...GREY).setFont('helvetica', 'normal').setFontSize(9);
  pdf.text(pdfText(`${teamName} · ${TITLE[d.kind]}`), M, M + 3);
  pdf.setTextColor(...NAVY).setFont('helvetica', 'bold').setFontSize(15);
  const name = pdf.splitTextToSize(pdfText(d.name) || TITLE[d.kind], inner - 56) as string[];
  pdf.text(name, M, M + 10);
  let y = M + 10 + name.length * 6;

  const info: string[] = [d.category, when(d)];
  if (d.kind === 'session' && (d.tStart || d.tEnd)) info.push([d.tStart, d.tEnd].filter(Boolean).join(' a '));
  if (d.coach.trim()) info.push(`Entrenador: ${d.coach.trim()}`);
  if (d.season.trim() && d.kind !== 'year') info.push(`Temporada ${d.season.trim()}`);
  pdf.setTextColor(...GREY).setFont('helvetica', 'normal').setFontSize(10);
  const inf = pdf.splitTextToSize(pdfText(info.filter(Boolean).join('  ·  ')), inner) as string[];
  pdf.text(inf, M, y);
  y += inf.length * 5;

  const objs: RowInput[] = [
    ['Objetivos técnicos', d.obj.tec.join(' · ')],
    ['Objetivos tácticos', d.obj.tac.join(' · ')],
    ['Notas', d.obj.text],
  ]
    .filter((r) => r[1].trim())
    .map((r) => [lab(r[0]), pdfText(r[1])]);
  const base = {
    margin: { left: M, right: M, top: M, bottom: 14 },
    theme: 'grid' as const,
    rowPageBreak: 'avoid' as const,
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 1.8, textColor: NAVY, lineColor: LINE, lineWidth: 0.2, overflow: 'linebreak' as const, valign: 'top' as const },
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold' as const },
  };
  const end = () => (pdf as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  if (objs.length) {
    autoTable(pdf, { ...base, startY: y, body: objs, columnStyles: { 0: { cellWidth: 38 } } });
    y = end() + 4;
  }

  const t = d.kind === 'year' ? yearTable(d) : d.kind === 'month' ? monthTable(d) : d.kind === 'week' ? weekTable(d) : await sessionTable(d);
  if (t.body.length) {
    autoTable(pdf, {
      ...base,
      startY: y,
      head: [t.head.map(pdfText)],
      body: t.body,
      columnStyles: Object.fromEntries(Object.entries(t.widths).map(([k, w]) => [k, { cellWidth: w }])),
      didDrawCell: (c) => {
        const id = c.section === 'body' ? (c.cell.raw as { id?: string } | null)?.id : undefined;
        const img = id ? t.images?.get(id) : undefined;
        if (img) pdf.addImage(img.data, 'JPEG', c.cell.x + 1.5, c.cell.y + 1.5, IMG_W, IMG_W * img.ratio);
      },
    });
    y = end() + 4;
  } else {
    pdf.setTextColor(...GREY).setFontSize(10);
    pdf.text('Todavía no tiene contenido.', M, y + 4);
    y += 10;
  }

  const extra: RowInput[] = [];
  if (d.kind === 'session') {
    const m = dayMins(d.cells);
    const av = availMin(d);
    if (m.total) {
      const parts = [`En cancha ${fmtMin(m.cancha)}`, m.fisica && `Prep. física ${fmtMin(m.fisica)}`, m.kine && `Kinesiología ${fmtMin(m.kine)}`, `Total ${fmtMin(m.total)}`, av && `Horario disponible ${fmtMin(av)}`];
      extra.push([lab('Resumen de tiempo'), pdfText(parts.filter(Boolean).join(' · '))]);
    }
    const e = d.eval;
    if (e?.done) {
      const nums = [EV_CUM.find((x) => x[0] === e.cum)?.[1], e.real !== undefined && `Duración real ${e.real} min`, e.present !== undefined && `${e.present} presentes`, e.rpe !== undefined && `RPE ${e.rpe}`];
      extra.push([{ content: 'Evaluación de la sesión', colSpan: 2, styles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold' } }]);
      extra.push([lab('Resultado'), pdfText(nums.filter(Boolean).join(' · '))]);
      for (const [k, l] of [['pos', 'Aspectos positivos'], ['mej', 'Aspectos por mejorar'], ['ok', 'Ejercicios que funcionaron'], ['mod', 'Modificaciones realizadas'], ['next', 'Para la siguiente sesión']] as const)
        if (e[k]?.trim()) extra.push([lab(l), pdfText(e[k])]);
    }
  }
  if (extra.length) autoTable(pdf, { ...base, startY: y, body: extra, columnStyles: { 0: { cellWidth: 38 } } });
}

/** Un PDF con una o varias planificaciones, cada una desde una hoja nueva. */
export async function buildPlanPdf(docs: PlanDoc[], teamName: string, title: string): Promise<Blob> {
  const o = (d: PlanDoc) => (d.kind === 'session' ? 'portrait' : 'landscape');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: o(docs[0]), compress: true });
  pdf.setProperties({ title: pdfText(title), creator: 'Murano Performance' });
  const logo = await toImage(`${import.meta.env.BASE_URL}brand/logo-full.png`).catch(() => null);
  for (const [i, d] of docs.entries()) {
    if (i) pdf.addPage('a4', o(d));
    await addPlan(pdf, d, teamName, logo);
  }
  const n = pdf.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    pdf.setPage(p);
    const W = pdf.internal.pageSize.getWidth();
    const H = pdf.internal.pageSize.getHeight();
    pdf.setTextColor(...GREY).setFont('helvetica', 'normal').setFontSize(8);
    pdf.text(pdfText(title), M, H - 6);
    pdf.text(`Página ${p} de ${n}`, W - M, H - 6, { align: 'right' });
  }
  return pdf.output('blob');
}
