// Marca del «Acceso de prueba». Vive en la pestaña: si se cierra, la prueba termina.
const KEY = 'mv.demo';

export function isDemo(): boolean {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function markDemo(on: boolean) {
  try {
    if (on) sessionStorage.setItem(KEY, '1');
    else sessionStorage.removeItem(KEY);
  } catch {
    // Sin almacenamiento: la prueba dura hasta recargar la página
  }
}
