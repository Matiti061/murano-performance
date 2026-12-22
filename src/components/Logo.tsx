const BASE = import.meta.env.BASE_URL;

/** Isotipo del club (la "M" de Murano). */
export function Logo({ size = 32 }: { size?: number }) {
  return <img src={`${BASE}brand/mark.png`} alt="" width={size} height={Math.round(size * 0.7)} className="logo" style={{ width: size, height: 'auto' }} />;
}

/** Logo completo: M + MURANO PUERTO MONTT. */
export function LogoFull({ width = 150 }: { width?: number }) {
  return <img src={`${BASE}brand/logo-full.png`} alt="Murano Puerto Montt" width={width} className="logo-full" style={{ width, height: 'auto' }} />;
}

/** Marca para fondos azul marino (barra superior). */
export function Brand({ sub = 'Planificación de entrenamientos · Voleibol' }: { sub?: string }) {
  return (
    <div className="brand">
      <img src={`${BASE}brand/mark-header.png`} alt="" width={52} height={36} />
      <div className="bt">
        <b>
          Murano <i>Performance</i>
        </b>
        <span>{sub}</span>
      </div>
    </div>
  );
}
