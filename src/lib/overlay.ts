import { useEffect, useRef } from 'react';

// Ventanas y pizarra abiertas, de la primera a la última. Cada una ocupa un lugar en el
// historial del navegador, para que el botón "atrás" del celular cierre solo la de encima
// en lugar de salir de la pantalla.
interface Layer {
  close(): void;
}
const layers: Layer[] = [];

/** Cuántas ventanas hay anotadas en el lugar actual del historial. */
export const layerDepth = () => Number((window.history.state as { mvLayers?: number } | null)?.mvLayers) || 0;

let timer = 0;
let own = false; // el "atrás" lo pidió la app al cerrarse una ventana

function sync() {
  window.clearTimeout(timer);
  // Diferido: si una ventana reemplaza a otra en el mismo toque, el historial no se mueve
  timer = window.setTimeout(() => {
    const have = layerDepth();
    if (layers.length > have) for (let i = have + 1; i <= layers.length; i++) window.history.pushState({ mvLayers: i }, '');
    else if (layers.length < have) {
      own = true;
      window.history.go(layers.length - have);
    }
  }, 0);
}

window.addEventListener('popstate', () => {
  if (own) own = false;
  else
    layers
      .slice(layerDepth())
      .reverse()
      .forEach((l) => l.close());
  sync();
});

/** Registra una ventana mientras está abierta. Devuelve si es la que está encima de todas. */
export function useOverlay(open: boolean, onClose: () => void): () => boolean {
  const close = useRef(onClose);
  close.current = onClose;
  const layer = useRef<Layer>({ close: () => close.current() });
  useEffect(() => {
    if (!open) return;
    const me = layer.current;
    layers.push(me);
    sync();
    return () => {
      layers.splice(layers.lastIndexOf(me), 1);
      sync();
    };
  }, [open]);
  return () => layers.at(-1) === layer.current;
}
