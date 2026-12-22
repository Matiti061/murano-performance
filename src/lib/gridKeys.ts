import type { KeyboardEvent } from 'react';

const MOVES: Record<string, [row: number, col: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

type Editable = HTMLTextAreaElement | HTMLInputElement;

/** Celda escribible (y visible) que ocupa la columna `col` de una fila; respeta los colspan. */
function editableAt(tr: HTMLTableRowElement, col: number): Editable | null {
  let start = 0;
  for (const cell of tr.cells) {
    const end = start + cell.colSpan;
    if (col >= start && col < end) {
      const el = cell.querySelector<Editable>('textarea, input');
      return el?.offsetParent ? el : null;
    }
    start = end;
  }
  return null;
}

/**
 * Flechas del teclado para pasar de una celda a otra en las tablas de planificación.
 * Dentro de un texto las flechas siguen moviendo el cursor: solo se cambia de celda
 * desde el final (abajo, derecha) o desde el inicio (arriba, izquierda).
 */
export function onGridKeyDown(e: KeyboardEvent<HTMLTableElement>) {
  const move = MOVES[e.key];
  if (!move || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.nativeEvent.isComposing) return;
  const from = e.target;
  if (!(from instanceof HTMLTextAreaElement || from instanceof HTMLInputElement)) return;
  const td = from.closest('td');
  const tr = td?.closest('tr');
  if (!td || !tr) return;

  const [dRow, dCol] = move;
  const forward = dRow + dCol > 0;
  if (from instanceof HTMLTextAreaElement) {
    const edge = forward ? from.value.length : 0;
    if (from.selectionStart !== edge || from.selectionEnd !== edge) return;
  } else if (dRow) {
    e.preventDefault(); // en los minutos, arriba y abajo no deben cambiar el número
  }

  let col = 0;
  for (const cell of tr.cells) {
    if (cell === td) break;
    col += cell.colSpan;
  }

  let target: Editable | null = null;
  if (dRow) {
    const rows = [...e.currentTarget.rows];
    for (let i = tr.rowIndex + dRow; !target && i >= 0 && i < rows.length; i += dRow) target = editableAt(rows[i], col);
  } else {
    const cols = [...tr.cells].reduce((n, c) => n + c.colSpan, 0);
    for (let c = forward ? col + td.colSpan : col - 1; !target && c >= 0 && c < cols; c += dCol) target = editableAt(tr, c);
  }
  if (!target) return;
  e.preventDefault();
  target.focus();
  if (target instanceof HTMLTextAreaElement) {
    const at = forward ? target.value.length : 0;
    target.setSelectionRange(at, at);
  } else target.select();
}
