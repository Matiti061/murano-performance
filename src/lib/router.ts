import { useEffect, useState } from 'react';
import { layerDepth } from './overlay';

// Enrutador mínimo basado en el hash (#/semana/2026-01-05). Funciona en cualquier
// hosting estático sin configurar redirecciones.

export function currentPath(): string[] {
  const hash = window.location.hash.replace(/^#\/?/, '');
  return hash.split('?')[0].split('/').filter(Boolean).map(decodeURIComponent);
}

// Cantidad de pantallas que abrimos dentro de la app (para que "volver" no salga de ella).
let depth = 0;

export function navigate(path: string, opts: { replace?: boolean } = {}) {
  const target = `#/${path.replace(/^\/+/, '')}`;
  if (opts.replace) window.history.replaceState(null, '', target);
  else {
    // Con una ventana abierta, la pantalla nueva ocupa el lugar de esa ventana en el historial
    if (layerDepth()) window.history.replaceState(null, '', target);
    else window.history.pushState(null, '', target);
    depth++;
  }
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function goBack(fallback: string) {
  if (depth > 0) {
    depth--;
    window.history.go(-1 - layerDepth());
  } else navigate(fallback, { replace: true });
}

export function useRoute(): string[] {
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    let last = currentPath().join('/');
    const onChange = () => {
      const next = currentPath();
      const key = next.join('/');
      if (key === last) return; // p. ej. "atrás" que solo cerró la pizarra
      last = key;
      setPath(next);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    window.addEventListener('popstate', onChange);
    return () => {
      window.removeEventListener('hashchange', onChange);
      window.removeEventListener('popstate', onChange);
    };
  }, []);
  return path;
}
