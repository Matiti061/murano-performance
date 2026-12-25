import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { CourtThumb } from '../components/Court';
import type { Drawing } from '../data/types';

/** Con «onload» y no «decode()», que se queda esperando si la pestaña no está al frente. */
export const toImage = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error('imagen'));
    img.src = src;
  });

/** Dibujo de la cancha en un lienzo de `w` píxeles de ancho. */
export const courtCanvas = (drawing: Drawing, w: number) => nodeCanvas(<CourtThumb drawing={drawing} label="" />, w);

/** Cualquier cancha (un SVG) en un lienzo de `w` píxeles de ancho. */
export async function nodeCanvas(node: ReactNode, w: number): Promise<HTMLCanvasElement> {
  const box = document.createElement('div');
  const root = createRoot(box);
  flushSync(() => root.render(node));
  const svg = box.querySelector('svg')!;
  const [, , vw, vh] = svg.getAttribute('viewBox')!.split(' ').map(Number);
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
  return c;
}

/** Imagen para enviar: el dibujo con el nombre de la jugada y del club arriba. */
export async function boardImage(drawing: Drawing, title: string, club: string): Promise<Blob> {
  const w = 1080;
  const band = 130;
  const court = await courtCanvas(drawing, w);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = court.height + band;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0b1f3a';
  g.fillRect(0, 0, w, band);
  g.fillStyle = '#009fe3';
  g.fillRect(0, band - 6, w, 6);
  g.fillStyle = '#ffffff';
  g.textBaseline = 'middle';
  g.font = "700 44px 'Montserrat', system-ui, sans-serif";
  g.fillText(title, 40, 48, w - 80);
  g.font = "400 28px 'Inter Variable', system-ui, sans-serif";
  g.fillStyle = '#c9d6e6';
  g.fillText(club, 40, 96, w - 80);
  g.drawImage(court, 0, band);
  return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('imagen'))), 'image/png'));
}
