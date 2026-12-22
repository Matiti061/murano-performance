/** Imprime con la orientación indicada (A4). */
export function printWith(orientation: 'portrait' | 'landscape') {
  const style = document.createElement('style');
  style.id = 'mv-page-style';
  style.textContent = `@page { size: A4 ${orientation}; margin: 10mm; }`;
  document.getElementById('mv-page-style')?.remove();
  document.head.appendChild(style);
  document.documentElement.dataset.print = orientation;
  const cleanup = () => {
    style.remove();
    delete document.documentElement.dataset.print;
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  // Pequeña espera para que el navegador aplique los estilos antes de abrir el diálogo
  setTimeout(() => window.print(), 50);
}
