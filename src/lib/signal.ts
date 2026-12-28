import { AppError } from '../data/backend';

/**
 * Para lo que solo sirve si llega al servidor (publicar o cerrar una encuesta). Sin señal,
 * Firestore deja la escritura en espera y no avisa: aquí se corta con un error de conexión.
 * Si la escritura llega después de haber avisado, se llama a `late` para ordenar lo que quedó.
 */
export async function withSignal<T>(run: () => Promise<T>, late?: (r: T) => void, ms = 10000): Promise<T> {
  if (!navigator.onLine) throw new AppError('offline');
  let gaveUp = false;
  const work = run();
  work.then(
    (r) => gaveUp && late?.(r),
    () => {},
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      gaveUp = true;
      reject(new AppError('offline'));
    }, ms);
  });
  try {
    return await Promise.race([work, limit]);
  } finally {
    clearTimeout(timer);
  }
}
