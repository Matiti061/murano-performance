// Objetivos sugeridos por etapa. Se guardan como «Fundamento: objetivo» para que la
// lista salga ordenada y el análisis pueda sumar los minutos por fundamento.

export type Stage = 'U12' | 'U14' | 'U16' | 'U18' | 'TC';
type Groups = [string, string[]][];

/** Etapa según el nombre de la categoría («U14 G1 Damas», «Sub 14», «TC Varones»…). */
export function stageOf(category: string): Stage | null {
  const c = category.trim();
  const m = /^(?:u|sub)[\s-]*(\d{1,2})\b/i.exec(c);
  if (m) {
    const n = Number(m[1]);
    return n <= 12 ? 'U12' : n <= 14 ? 'U14' : n <= 16 ? 'U16' : n <= 19 ? 'U18' : 'TC';
  }
  return /^(tc|todo competidor|adult)/i.test(c) ? 'TC' : null;
}

const TEC: Record<Stage, Groups> = {
  U12: [
    ['Saque', ['por abajo, que pase la red y caiga dentro', 'primeros saques por arriba, desde cerca']],
    ['Recepción', ['ubicarse antes de que llegue el balón', 'antebrazos con el balón alto y al centro']],
    ['Armado', ['toque de dedos sobre la frente', 'pase alto hacia un compañero']],
    ['Ataque', ['enviar con intención a un espacio libre', 'carrera de aproximación sin balón y con balón suave']],
    ['Defensa', ['posición de espera baja y lista', 'moverse hacia el balón y mantenerlo en juego']],
    ['Movimiento', ['desplazarse, frenar y tocar con equilibrio', 'saltar y caer con los dos pies']],
  ],
  U14: [
    ['Saque', ['flotante de pie, regular', 'dirigido a zonas 1, 6 y 5']],
    ['Recepción', ['de saque flotante hacia zona 2-3', 'moverse primero y tocar con el cuerpo detenido']],
    ['Armado', ['pelota alta a zonas 4 y 2', 'todos arman la segunda pelota de dedos']],
    ['Ataque', ['carrera de 3 pasos y golpe arriba', 'dirigir en paralela y en diagonal']],
    ['Bloqueo', ['posición de manos y salto a tiempo', 'desplazamiento lateral junto a la red']],
    ['Defensa', ['de ataque fácil, balón alto al centro', 'caída segura hacia adelante y al lado']],
    ['Movimiento', ['aterrizar con rodillas alineadas', 'coordinar carrera, salto y golpe']],
  ],
  U16: [
    ['Saque', ['flotante con velocidad y baja altura sobre la red', 'inicio del flotante con salto', 'buscar al receptor o la zona elegida']],
    ['Recepción', ['de saque flotante difícil, con dedos y antebrazos', 'lateral y con desplazamiento largo']],
    ['Armado', ['misma postura para armar adelante y atrás', 'primer tiempo con recepción buena', 'pelota alta desde fuera de la zona ideal']],
    ['Ataque', ['variar potencia, colocada y toque', 'primer tiempo y ataque de zaga', 'atacar pelota alta contra bloqueo']],
    ['Bloqueo', ['doble en las puntas, cerrado', 'leer al armador antes de saltar']],
    ['Defensa', ['de ataque fuerte según el bloqueo', 'recuperar balones lejanos con técnica segura']],
    ['Transición', ['de defensa o bloqueo a carrera de ataque']],
  ],
  U18: [
    ['Saque', ['flotante con salto, regular', 'potente con salto para quienes estén listos', 'cambiar zona y ritmo según el rival']],
    ['Recepción', ['de saque con salto', 'recibir y salir a atacar']],
    ['Armado', ['rápido a las puntas', 'distribuir según el bloqueo rival', 'primer tiempo con recepción media']],
    ['Ataque', ['usar las manos del bloqueo', 'zaga por zonas 1 y 6', 'resolver con pelota alta sin regalar el punto']],
    ['Bloqueo', ['lectura del armador y cierre del central', 'manos penetrando y orientadas a la cancha']],
    ['Defensa', ['leer hombro y carrera del atacante', 'control del balón para armar el contraataque']],
    ['Transición', ['contraataque con tres o más opciones']],
  ],
  TC: [
    ['Saque', ['según el plan contra el rival', 'presionar con pocos errores en puntos clave']],
    ['Recepción', ['eficiencia ante saque con salto', 'ajustar puestos según el sacador']],
    ['Armado', ['velocidad y precisión con cada atacante', 'elegir opción según rotación y bloqueo']],
    ['Ataque', ['eficiencia en pelota alta', 'variar golpes según bloqueo y defensa', 'combinar primer tiempo y zaga']],
    ['Bloqueo', ['doble y triple según el rival', 'tocar el balón para facilitar la defensa']],
    ['Defensa', ['ubicarse según la tendencia del atacante', 'defender y dejar un balón jugable']],
    ['Transición', ['convertir en punto la primera opción de contraataque']],
  ],
};

const TAC: Record<Stage, Groups> = {
  U12: [
    ['Recepción', ['en 4 contra 4 con tres receptores', 'avisar «mía» antes de tocar']],
    ['Ataque', ['jugar a tres toques', 'mirar el campo rival antes de enviar']],
    ['Defensa', ['ocupar los espacios de la cancha', 'volver a la posición después de cada toque']],
    ['Juego', ['4 contra 4 con rotación', 'reglas básicas y respeto por el juego']],
  ],
  U14: [
    ['Recepción', ['en W o con 4 receptores', 'quién toma el balón entre dos']],
    ['Ataque', ['ofensiva simple con zonas 4 y 2', 'cobertura del atacante']],
    ['Defensa', ['ubicación básica con y sin bloqueo', 'responder a la pelota fácil del rival']],
    ['Juego', ['rotaciones y posiciones en 6 contra 6', 'todos pasan por todos los puestos']],
  ],
  U16: [
    ['Recepción', ['con 3 o 4 receptores según la rotación', 'penetración del armador']],
    ['Ataque', ['sistema 5-1 o 4-2 con penetración', 'primer tiempo como opción real', 'cobertura según la zona de ataque']],
    ['Defensa', ['coordinar bloqueo doble y defensa', 'cubrir la colocada']],
    ['Juego', ['cambios de posición después del saque', 'pasar de defensa a ataque en orden']],
  ],
  U18: [
    ['Recepción', ['con 3 receptores y líbero', 'corregir las rotaciones débiles']],
    ['Ataque', ['sistema 5-1 con combinaciones', 'opciones según la calidad de la recepción', 'ataque de zaga dentro del sistema']],
    ['Defensa', ['bloqueo–defensa por zonas asignadas', 'relación entre saque y bloqueo']],
    ['Juego', ['contraataque organizado', 'jugar finales de set', 'leer al rival y ajustar']],
  ],
  TC: [
    ['Recepción', ['salir en la primera recepción', 'ajustes por rotación y sacador rival']],
    ['Ataque', ['plan ofensivo por rotación', 'aprovechar al bloqueador más débil']],
    ['Defensa', ['bloqueo–defensa según el estudio del rival', 'saque, bloqueo y defensa como un solo plan']],
    ['Juego', ['contraataque y segunda jugada', 'manejo de momentos críticos del set', 'cambios y roles de cada jugador']],
  ],
};

/** Objetivos agrupados por fundamento, o null si la categoría no tiene lista propia. */
export function stageObjectives(category: string, group: 'tec' | 'tac'): Groups | null {
  const s = stageOf(category);
  return s ? (group === 'tec' ? TEC : TAC)[s].map(([f, l]) => [f, l.map((x) => `${f}: ${x}`)]) : null;
}

const FUNDS = new Set(Object.values(TEC).flatMap((g) => g.map((x) => x[0])));
/** Fundamento de un objetivo («Saque: dirigido…» → «Saque»); los demás quedan igual. */
export function fundOf(objective: string) {
  const f = objective.split(':')[0].trim();
  return FUNDS.has(f) ? f : objective === 'Contraataque y transición' ? 'Transición' : objective;
}
