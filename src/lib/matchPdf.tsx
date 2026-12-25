// Plan de juego en PDF, para la charla con el equipo. No incluye la evaluación.

import { jsPDF } from 'jspdf';
import autoTable, { type CellDef, type RowInput } from 'jspdf-autotable';
import { attackerFilled, frontAttackers, gpOf, GP_SECTIONS, numLabel, ROLE_NAME, ROT_ORDER, rotationFilled, rotationOf } from '../data/gameplan';
import type { PlanDoc, Player } from '../data/types';
import { AttackCourt, attackerTitle } from '../screens/matches/Attackers';
import { nodeCanvas, toImage } from './courtImage';
import { footers, heading, lab, lastY, M, NAVY, pdfText, TABLE } from './planPdf';

const title = (t: string, span: number): RowInput => [{ content: t, colSpan: span, styles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold' } }];

export async function buildMatchPdf(d: PlanDoc, players: Player[], teamName: string, name: string): Promise<Blob> {
  const gp = gpOf(d);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  pdf.setProperties({ title: pdfText(name), creator: 'Murano Performance' });
  const logo = await toImage(`${import.meta.env.BASE_URL}brand/logo-full.png`).catch(() => null);
  const W = pdf.internal.pageSize.getWidth() - 2 * M;
  const day = d.date ? new Date(`${d.date}T00:00`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
  let y = heading(pdf, logo, `${teamName} · Plan de juego`, d.name, [d.category, day.charAt(0).toUpperCase() + day.slice(1), d.tStart, gp.place, gp.event]);

  const table = (body: RowInput[], widths: Record<number, number>) => {
    if (!body.length) return;
    autoTable(pdf, { ...TABLE, startY: y, body, columnStyles: Object.fromEntries(Object.entries(widths).map(([k, w]) => [k, { cellWidth: w }])) });
    y = lastY(pdf) + 4;
  };

  table(
    GP_SECTIONS.filter((s) => gp.text[s.k]?.trim()).map((s) => [lab(s.t), pdfText(gp.text[s.k]!)]),
    { 0: 38 },
  );

  const own = gp.six.map((id) => players.find((p) => p.id === id));
  if (own.some(Boolean)) {
    const cell = (z: number) => {
      const p = own[z - 1];
      return pdfText(`Zona ${z}\n${p ? `${p.number !== undefined ? `${p.number} · ` : ''}${p.name}` : '-'}`);
    };
    table([title('Formación inicial (la red va arriba)', 3), [4, 3, 2].map(cell), [5, 6, 1].map(cell)], { 0: W / 3, 1: W / 3, 2: W / 3 });
  }

  const rots = ROT_ORDER.filter((z) => rotationFilled(rotationOf(gp, z)));
  if (rots.length) {
    const head = [gp.auto ? 'Su armador/a en' : 'Rotación', 'Atacan adelante', 'Sacar a', 'Evitar', 'Bloqueo', 'Arma más por'];
    table(
      [
        title('Rotaciones del rival', 6),
        head.map(lab),
        ...rots.map((z): RowInput => {
          const r = rotationOf(gp, z);
          const front = gp.auto
            ? frontAttackers(gp, z)
                .sort((a, b) => a.zone - b.zone)
                .map((p) => `Z${p.zone}: ${p.num ? numLabel(p.num) : ROLE_NAME[p.role]}`)
                .join('\n')
            : r.front;
          return [
            lab(gp.auto ? `Zona ${z}` : String(z)),
            ...[front, [r.serve, r.alt && `Si no: ${r.alt}`].filter(Boolean).join('\n'), r.avoid, r.block, [r.sets.join(', '), r.note].filter(Boolean).join('\n')].map(pdfText),
          ];
        }),
      ],
      { 0: 22, 1: 30 },
    );
  }

  const habits = ([['Con mal pase', gp.setter.bad], ['Si no hizo el punto', gp.setter.second], ['Desde el punto 20', gp.setter.late]] as const).filter((h) => h[1].trim());
  if (habits.length) table([title('Costumbres de su armador/a', 2), ...habits.map((h): RowInput => [lab(h[0]), pdfText(h[1])])], { 0: 38 });

  const att = gp.att.filter(attackerFilled);
  if (att.length) {
    // Dos atacantes por fila: dibujo y notas, dibujo y notas
    const IMG = 42;
    const imgs = await Promise.all(att.map((a) => nodeCanvas(<AttackCourt a={a} />, 480)));
    const h = (IMG * imgs[0].height) / imgs[0].width;
    const pair = (i: number): CellDef[] => {
      const a = att[i];
      if (!a) return [{ content: '', colSpan: 2 }];
      const notes = [attackerTitle(a), a.style && `Cómo es: ${a.style}`, a.block && `Bloqueo: ${a.block}`, a.defense && `Defensa: ${a.defense}`, a.watch && `Ojo con: ${a.watch}`];
      return [{ content: '', id: i, styles: { minCellHeight: h + 3 } } as CellDef, { content: pdfText(notes.filter(Boolean).join('\n')) }];
    };
    const rows: RowInput[] = [];
    for (let i = 0; i < att.length; i += 2) rows.push([...pair(i), ...pair(i + 1)]);
    // Si no caben todos, van juntos en la hoja siguiente
    if (y + 8 + rows.length * (h + 3) > pdf.internal.pageSize.getHeight() - 14) {
      pdf.addPage();
      y = M;
    }
    autoTable(pdf, {
      ...TABLE,
      startY: y,
      body: [title('Atacantes, vistos desde nuestra cancha (naranjo: más seguido · azul: a veces)', 4), ...rows],
      columnStyles: { 0: { cellWidth: IMG + 3 }, 1: { cellWidth: W / 2 - IMG - 3 }, 2: { cellWidth: IMG + 3 }, 3: { cellWidth: W / 2 - IMG - 3 } },
      didDrawCell: (c) => {
        const i = (c.cell.raw as { id?: number } | null)?.id;
        if (c.section === 'body' && typeof i === 'number') pdf.addImage(imgs[i].toDataURL('image/jpeg', 0.9), 'JPEG', c.cell.x + 1.5, c.cell.y + 1.5, IMG, h);
      },
    });
  }
  footers(pdf, name);
  return pdf.output('blob');
}
