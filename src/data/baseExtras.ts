// Variantes, progresiones y dibujo de los ejercicios base, por nombre.
// Los de kinesiología no llevan dibujo: la cancha no ayuda a explicarlos.

import type { Drawing } from './types';
import { ball, cone, draw, field, half, move, pass, pl, text, type S } from './draw';

export const six = (team: 'A' | 'B'): S[] => {
  const own: [string, number, number][] = [['1', 7.4, 15.5], ['2', 7.4, 11], ['3', 4.5, 10.6], ['4', 1.6, 11], ['5', 1.6, 15.5], ['6', 4.5, 16.4]];
  return own.map(([l, x, y]) => (team === 'A' ? pl('A', l, x, y) : pl('B', l, 9 - x, 18 - y)));
};

export const BASE_EXTRAS: Record<string, { variants: string; progressions: string; drawing?: Drawing }> = {
  'Activación con balón en parejas': {
    variants: 'Más fácil: atrapar y lanzar. Más difícil: alternar el pase con un paso atrás.',
    progressions: 'Lanzar y atrapar → toque de dedos → dedos y antebrazos alternados → con desplazamiento lateral.',
    drawing: half(pl('A', '1', 2.5, 11), pl('A', '2', 2.5, 16), ball(3.3, 11), pass(2.2, 11.8, 2.2, 15.2), pass(2.8, 15.2, 2.8, 11.8), pl('A', '3', 6.5, 11), pl('A', '4', 6.5, 16), ball(7.3, 11), pass(6.5, 11.8, 6.5, 15.2), move(7.3, 16, 8.7, 16)),
  },
  'Juego de activación con desplazamientos': {
    variants: 'Más fácil: caminar rápido o usar un espacio más grande. Más difícil: el que escapa lleva un balón.',
    progressions: 'Un perseguidor → dos perseguidores → solo pasos laterales → en parejas de la mano.',
    drawing: half(cone(0, 9.6), cone(9, 9.6), cone(0, 18), cone(9, 18), pl('B', '1', 4.5, 13.5), move(4, 12.9, 2.6, 11.7), pl('A', '1', 2, 11), move(1.6, 11.7, 1, 13.6), pl('A', '2', 7, 11.5), move(7.5, 12.1, 8.2, 13.8), pl('A', '3', 2.5, 16.3), move(3.3, 16.4, 5, 16.8), pl('A', '4', 7, 16), move(7, 15.2, 6.6, 13.8)),
  },
  'Saque flotante a zonas': {
    variants: 'Más fácil: sacar desde más cerca o con zonas más grandes. Más difícil: sacar con carrera corta o anunciar la zona antes.',
    progressions: 'Que pase y caiga dentro → zonas 1, 6 y 5 → más velocidad y menos altura → frente a receptores.',
    drawing: draw(cone(1.5, 2), cone(4.5, 2), cone(7.5, 2), pl('A', '1', 2, 19), pl('A', '2', 4.5, 19), pl('A', '3', 7, 19), ball(2.8, 18.7), pass(2, 18.2, 1.5, 2.7), pass(4.5, 18.2, 4.5, 2.7), pass(7, 18.2, 7.5, 2.7)),
  },
  'Saque con objetivo y puntaje': {
    variants: 'Más fácil: vale un punto todo saque que entra. Más difícil: el error resta un punto.',
    progressions: 'Puntaje individual → por equipos → el entrenador indica la zona → con receptores que intentan evitar el punto.',
    drawing: draw(cone(1.5, 2.2), cone(4.5, 2.2), cone(7.5, 2.2), cone(1.5, 15.8), cone(4.5, 15.8), cone(7.5, 15.8), pl('A', '1', 7, 19), pl('A', '2', 8.4, 19), pl('B', '1', 2, -1), pl('B', '2', 0.6, -1), ball(6.2, 18.8), pass(7, 18.2, 7.4, 2.9), pass(2, -0.2, 1.6, 15.1)),
  },
  'Recepción en W': {
    variants: 'Más fácil: el saque se lanza desde media cancha. Más difícil: saque más fuerte o con salto.',
    progressions: 'Ubicarse sin balón → balón lanzado → saque flotante a un receptor avisado → saque a cualquier zona.',
    drawing: draw(pl('B', '1', 1.5, -1), ball(2.3, -0.8), pass(1.8, -0.2, 5.6, 14.9), pl('A', '1', 1.4, 12.6), pl('A', '2', 4.5, 13), pl('A', '3', 7.6, 12.6), pl('A', '4', 3.1, 15.7), pl('A', '5', 5.9, 15.7), pl('A', 'A', 6, 9.9), pass(6, 14.9, 6, 10.7)),
  },
  'Recepción y pase en parejas': {
    variants: 'Más fácil: lanzar con las dos manos y a poca distancia. Más difícil: lanzar a un lado para obligar a moverse.',
    progressions: 'Balón lanzado al cuerpo → balón al lado → saque corto → saque desde la línea de fondo.',
    drawing: half(pl('B', '1', 4.5, 10.3), ball(5.2, 10.3), pl('A', '1', 4.5, 16), pass(4.5, 11.1, 4.5, 15.2), cone(7, 11), pass(5, 15.3, 6.8, 11.6)),
  },
  'Armado a zona 4 y 2': {
    variants: 'Más fácil: el armador atrapa y arma desde su propio lanzamiento. Más difícil: recibe el pase con salto.',
    progressions: 'Balón lanzado y un solo destino → alternar zonas 4 y 2 → el entrenador avisa la zona tarde → con atacantes.',
    drawing: half(pl('A', '1', 4.5, 15.5), ball(5.2, 15.2), pass(4.7, 14.7, 5.6, 11), pl('A', 'A', 5.8, 10.2), cone(0.9, 10.2), cone(8.4, 10.2), pass(5, 10, 1.4, 10), pass(6.6, 10.1, 8, 10.1)),
  },
  'Armado con desplazamiento': {
    variants: 'Más fácil: el armador sabe a dónde va el balón. Más difícil: se agrega un salto o un giro antes de salir.',
    progressions: 'Un paso → tres pasos → desplazamiento a cualquier lado → con recepción real.',
    drawing: half(pl('A', 'E', 4.5, 16.5), ball(5.3, 16.5), pl('A', 'A', 5.8, 10.2), move(5.2, 10.7, 3.9, 12.1), pass(4.3, 15.7, 3.6, 13), pass(3, 12.2, 1.2, 10.5), cone(0.9, 10), move(6.4, 10.7, 7.4, 12.2)),
  },
  'Ataque de punta con pase fijo': {
    variants: 'Más fácil: balón sostenido o lanzado por el entrenador. Más difícil: con un bloqueador al frente.',
    progressions: 'Carrera sin balón → balón lanzado → pase del armador → elegir paralela o diagonal según el bloqueo.',
    drawing: draw(pl('A', 'E', 4.5, 15), ball(5.2, 15), pass(4.7, 14.2, 5.5, 11), pl('A', 'A', 5.8, 10.2), pass(5, 10, 2.1, 9.8), pl('A', 'P', 0.7, 13), move(0.8, 12.2, 1.4, 10.4), cone(1.3, 2.5), cone(7.5, 3.5), pass(1.4, 9.3, 1.3, 3.2), pass(1.7, 9.4, 7.1, 4)),
  },
  'Ataque desde zaga': {
    variants: 'Más fácil: atacar sin salto detrás de la línea. Más difícil: con bloqueo doble.',
    progressions: 'Carrera y salto sin balón → balón lanzado → pase del armador → después de recibir.',
    drawing: draw(pl('A', 'A', 5.8, 10.2), ball(6.5, 9.8), pl('A', '1', 7.5, 16.3), move(7.5, 15.5, 7.4, 12.9), pass(6.1, 11, 7.1, 12.2), pl('A', '6', 4.3, 16.3), move(4.3, 15.5, 4.4, 12.9), pass(5.5, 11, 4.7, 12.2), pass(7.3, 11.8, 5.8, 3), cone(5.7, 2.4), cone(1.6, 3), pass(4.2, 11.8, 1.8, 3.6)),
  },
  'Bloqueo con desplazamiento lateral': {
    variants: 'Más fácil: sin salto, marcando el lugar con las manos. Más difícil: dos bloqueos seguidos en zonas distintas.',
    progressions: 'Paso lateral → paso cruzado → con atacante que lanza → con atacante que remata.',
    drawing: draw(pl('B', '4', 7.5, 7.3), pl('B', '3', 4.5, 7.3), pl('B', '2', 1.5, 7.3), pl('A', 'C', 4.5, 9.9), move(3.7, 9.9, 1.8, 9.9), move(5.3, 9.9, 7.2, 9.9), pl('A', '1', 3.7, 12.5), pl('A', '2', 5.3, 12.5)),
  },
  'Bloqueo doble con lectura': {
    variants: 'Más fácil: el armador avisa a quién le pasa. Más difícil: el armador puede usar también primer tiempo.',
    progressions: 'Cerrar sin balón → pase conocido → pase a cualquiera de las puntas → ataque real con defensa detrás.',
    drawing: draw(pl('B', 'A', 3.2, 7.8), ball(3.9, 7.4), pl('B', '4', 7.8, 5.8), move(7.7, 6.6, 7.6, 7.6), pass(4.1, 7.8, 6.9, 7.8), pl('B', '2', 0.9, 5.8), pass(2.5, 7.8, 1.3, 7.8), pl('A', 'C', 4.5, 10), move(5.3, 10, 6, 10), pl('A', 'P', 7.8, 10), pl('A', '4', 1.2, 10)),
  },
  'Defensa de campo en 6': {
    variants: 'Más fácil: el entrenador avisa la zona y golpea suave. Más difícil: mezcla remate, colocada y toque.',
    progressions: 'Ubicarse sin balón → ataque suave y avisado → ataque libre → defender, armar y contraatacar.',
    drawing: draw(pl('B', 'E', 7.6, 7.6), ball(6.8, 7.8), pl('A', '2', 7.8, 10), pl('A', '3', 6.5, 10), pl('A', '4', 2.5, 12.2), pl('A', '5', 1.4, 15), pl('A', '6', 4.5, 17), pl('A', '1', 7.8, 14.7), pass(7.1, 8.3, 2, 14.4)),
  },
  'Defensa con rolido': {
    variants: 'Más fácil: hacer la caída desde rodillas y sobre colchoneta. Más difícil: dos balones seguidos, uno a cada lado.',
    progressions: 'Caída sin balón → balón rodado → balón lanzado cerca → balón lejano y volver a la posición.',
    drawing: half(pl('A', 'E', 4.5, 10.3), ball(5.2, 10.3), pl('A', '1', 4.5, 16.5), move(3.9, 16, 2.3, 14.6), pass(4.1, 11, 2, 13.8), move(5.1, 16, 6.7, 14.6), pass(4.9, 11, 7, 13.8)),
  },
  'Cobertura de ataque': {
    variants: 'Más fácil: el entrenador lanza el rebote. Más difícil: bloqueo real y ataque por cualquier punta.',
    progressions: 'Ubicarse sin balón → rebote lanzado → rebote en bloqueo → cubrir y seguir jugando.',
    drawing: draw(pl('B', '3', 2.6, 8), pl('B', '2', 1.2, 8), pl('A', 'P', 1.6, 10), ball(2.3, 9.4), pass(2.5, 9.6, 2.9, 11.3), pl('A', 'A', 4, 10.8), pl('A', '6', 3.2, 12.4), pl('A', '5', 1.3, 12.9), pl('A', '3', 5.8, 13.2), pl('A', '1', 5.6, 16)),
  },
  'Cobertura y contraataque': {
    variants: 'Más fácil: el rebote se lanza alto. Más difícil: el punto vale solo si se ataca por la otra punta.',
    progressions: 'Cubrir y atrapar → cubrir alto al armador → cubrir, armar y atacar → jugar el punto completo.',
    drawing: draw(pl('B', '3', 2.6, 8), pl('B', '2', 1.2, 8), pl('A', 'P', 1.6, 10), ball(2.3, 9.4), pl('A', '5', 1.3, 13), pl('A', '6', 3.2, 12.4), pass(2.5, 9.6, 2.9, 11.5), pass(3.6, 11.7, 5.1, 10.6), pl('A', 'A', 5.8, 10.2), pass(6.5, 9.9, 7.7, 9.8), pl('A', '2', 8.2, 13), move(8.2, 12.2, 8, 10.5), pass(7.9, 9.2, 5.5, 3.5)),
  },
  'Transición defensa-ataque': {
    variants: 'Más fácil: el primer balón se lanza alto. Más difícil: el atacante parte desde el bloqueo.',
    progressions: 'Salir y hacer la carrera sin balón → defensa fácil → defensa de ataque real → contraataque con bloqueo rival.',
    drawing: draw(pl('B', 'E', 4.6, 7.6), ball(5.4, 7.6), pass(4.4, 8.4, 2.4, 15.1), pl('A', '5', 2.2, 16), pass(3, 15.4, 5.3, 11), pl('A', 'A', 5.8, 10.2), pass(5, 10, 2.1, 9.8), pl('A', 'P', 1.9, 11.7), move(1.4, 12.3, 0.6, 13.3), move(0.5, 12.9, 1, 10.4)),
  },
  'Transición bloqueo-ataque': {
    variants: 'Más fácil: saltar al bloqueo sin atacante. Más difícil: el entrenador lanza apenas caen.',
    progressions: 'Bloquear y abrirse → abrirse y atacar balón lanzado → con armador → dentro del juego.',
    drawing: draw(pl('A', 'E', 6.5, 15.5), ball(7.2, 15.5), pass(6.4, 14.7, 6, 11.1), pl('A', 'A', 5.9, 10.3), pl('A', 'P', 1.6, 9.9), move(1.3, 10.6, 0.6, 12.7), move(1, 12.8, 2.1, 10.8), pl('A', 'C', 4.2, 9.9), move(4.1, 10.7, 3.8, 12.7), pass(5.2, 10.7, 2.6, 10.6)),
  },
  'Rotaciones y posiciones': {
    variants: 'Más fácil: con conos numerados en el piso. Más difícil: el entrenador pide una rotación al azar.',
    progressions: 'Caminar las rotaciones → con saque → con cambio de posición después del saque → jugar una rotación hasta ganar 2 puntos.',
    drawing: half(pl('A', '1', 7.5, 15.8), pl('A', '2', 7.5, 11), pl('A', '3', 4.5, 11), pl('A', '4', 1.5, 11), pl('A', '5', 1.5, 15.8), pl('A', '6', 4.5, 15.8), move(6.7, 15.8, 5.3, 15.8), move(3.7, 15.8, 2.3, 15.8), move(1.5, 15, 1.5, 11.8), move(2.3, 11, 3.7, 11), move(5.3, 11, 6.7, 11), move(7.5, 11.8, 7.5, 15)),
  },
  'Sistema de recepción de 3 y 4 jugadores': {
    variants: 'Más fácil: 4 receptores y saque suave. Más difícil: 3 receptores y saque con salto.',
    progressions: '4 receptores → 3 receptores → con penetración del armador → recibir y atacar en cada rotación.',
    drawing: draw(pl('B', '1', 1.5, -1), ball(2.3, -0.8), pass(1.8, -0.2, 4.3, 14.4), pl('A', '5', 1.6, 14.6), pl('A', '6', 4.5, 15.2), pl('A', 'P', 6.8, 14.6), pl('A', 'A', 8.4, 16.4), move(8.3, 15.6, 6.4, 10.7), pass(4.7, 14.4, 5.7, 10.6), pl('A', '4', 0.8, 10.3), pl('A', 'C', 2.4, 10.2)),
  },
  'Pase y toque repetido': {
    variants: 'Más fácil: atrapar entre un toque y otro. Más difícil: autopase y pase, o apoyado en una rodilla.',
    progressions: 'Contra la pared → en parejas a 3 m → a 5 m → en movimiento.',
    drawing: half(pl('A', '1', 2, 12), pl('A', '2', 2, 16), ball(2.8, 12), pass(1.7, 12.8, 1.7, 15.2), pass(2.3, 15.2, 2.3, 12.8), pl('A', '3', 4.5, 12), pl('A', '4', 4.5, 16), pass(4.2, 12.8, 4.2, 15.2), pass(4.8, 15.2, 4.8, 12.8), pl('A', '5', 7, 12), pl('A', '6', 7, 16), pass(6.7, 12.8, 6.7, 15.2), pass(7.3, 15.2, 7.3, 12.8)),
  },
  'Circuito técnico por estaciones': {
    variants: 'Más fácil: dos estaciones y más tiempo en cada una. Más difícil: contar aciertos por estación.',
    progressions: 'Aprender cada estación → rotar por tiempo → rotar por aciertos → unir dos estaciones con el mismo balón.',
    drawing: draw(pl('A', '1', 4.4, 19), ball(5.2, 18.8), pass(4.4, 18.2, 4.4, 3), text('Saque', 2.7, 19), pl('A', '2', 7.4, 16.2), pl('A', 'E', 7.4, 13), pass(7.4, 13.8, 7.4, 15.4), text('Recibe', 7.4, 17.4), pl('A', '3', 5.8, 10.4), pass(6.5, 10.2, 8.3, 10.2), text('Arma', 6.6, 11.5), pl('A', '4', 1, 13), move(1, 12.2, 1.4, 10.3), text('Ataca', 1.6, 14.2)),
  },
  '3 contra 3 con restricciones': {
    variants: 'Más fácil: se puede atrapar el segundo toque. Más difícil: el ataque debe ir a la zona que se anuncia.',
    progressions: 'Balón lanzado para empezar → con saque → tres toques obligatorios → ataque con salto.',
    drawing: draw(...field(9, 12), pl('A', '1', 4.5, 14), ball(5.2, 13.5), pl('A', 'A', 5.8, 10.2), pl('A', 'P', 1, 12.8), pass(4.8, 13.2, 5.6, 11), pass(5, 10, 2, 9.8), move(1.1, 12, 1.4, 10.4), pl('B', '1', 4.5, 4), pl('B', '2', 6.8, 7), pl('B', '3', 2.2, 7)),
  },
  'Recepción, armado y ataque': {
    variants: 'Más fácil: el primer balón se lanza. Más difícil: atacar contra un bloqueador.',
    progressions: 'Balón lanzado → saque suave → saque a zonas → el armador elige entre dos atacantes.',
    drawing: draw(pl('B', '1', 1.5, -1), ball(2.3, -0.8), pass(1.8, -0.2, 4.3, 15.2), pl('A', '1', 4.5, 16), pass(4.7, 15.2, 5.6, 11), pl('A', 'A', 5.8, 10.2), pass(5, 10, 2, 9.8), pl('A', 'P', 0.8, 13), move(0.9, 12.2, 1.4, 10.4), pass(1.7, 9.3, 7, 3.4)),
  },
  'Juego 6 vs 6 con puntos': {
    variants: 'Más fácil: partir con balón fácil del entrenador. Más difícil: vale doble el punto que usa lo trabajado en la sesión.',
    progressions: 'Balón fácil para empezar → con saque → sets cortos → desde 20 iguales.',
    drawing: draw(...six('A'), ...six('B')),
  },
  'Juego con ventaja': {
    variants: 'Más fácil: 2 puntos de ventaja. Más difícil: empezar 20 a 23.',
    progressions: 'Ventaja corta → ventaja de 3 → final de set → el que pierde el punto cambia de sacador.',
    drawing: draw(...six('A'), ...six('B'), text('0', -1.2, 13.5), text('3', -1.2, 4.5)),
  },
  'Circuito de saltos y aterrizajes': {
    variants: 'Más fácil: solo aterrizajes desde poca altura. Más difícil: aterrizar en una pierna, si ya domina las dos.',
    progressions: 'Aprender a caer → saltos bajos en el lugar → saltos laterales → salto al cajón.',
    drawing: half(pl('A', '1', 2, 17), cone(2, 15.2), cone(2, 13.4), cone(2, 11.6), move(2.6, 16.2, 2.6, 14.4), move(2.6, 14.2, 2.6, 12.5), move(2.6, 12.3, 2.6, 10.6), pl('A', '2', 6.5, 15.5), cone(5.2, 14), cone(7.8, 14), move(6.2, 14.7, 5, 14.7), move(6.8, 14.7, 8, 14.7), text('Al frente', 2, 18.6), text('Lateral', 6.5, 17)),
  },
  'Carrera de velocidad y agilidad': {
    variants: 'Más fácil: menos cambios de dirección. Más difícil: salir a una señal o con un balón al final.',
    progressions: 'Correr y frenar → un cambio de dirección → varios cambios → reaccionar a una señal.',
    drawing: half(pl('A', '1', 1.2, 17), cone(3.8, 14.8), cone(1.2, 12.6), cone(3.8, 10.4), move(1.7, 16.4, 3.3, 15.1), move(3.4, 14.5, 1.7, 13), move(1.6, 12.2, 3.3, 10.7), pl('A', '2', 7, 17), cone(7, 10.4), move(6.7, 16.2, 6.7, 11), move(7.3, 11, 7.3, 16.2)),
  },
  'Protocolo preventivo de 20 minutos': {
    variants: 'Más fácil: menos repeticiones y apoyo en la pared. Más difícil: superficie inestable, si no hay dolor.',
    progressions: 'Aprender la técnica → completar los tiempos → sumar equilibrio en una pierna → sumar dificultad técnica.',
  },
  'Estabilidad de tobillo y rodilla': {
    variants: 'Más fácil: con apoyo de una mano. Más difícil: pasar un balón mientras se mantiene el equilibrio.',
    progressions: 'Dos piernas → una pierna → una pierna con movimiento → salto corto y equilibrio.',
  },
  'Hombro y core para el ataque': {
    variants: 'Más fácil: plancha con rodillas apoyadas. Más difícil: banda elástica suave en Y-T-W.',
    progressions: 'Control sin carga → mantener más tiempo → banda suave → combinar con el gesto de ataque.',
  },
};
