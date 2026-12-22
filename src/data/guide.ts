// Guía de planificación del club (contenido de la app original de Murano Performance).

export interface GuideTab {
  id: string;
  t: string;
  intro: string;
  cols: string[];
  rows: string[][];
  tips?: string[];
}

export const GUIDE: GuideTab[] = [
  {
    "id": "res",
    "t": "Resumen",
    "intro": "La planificación tiene tres niveles, de lo general a lo específico. Lo que escribes abajo tiene que tener lógica con lo de arriba.",
    "cols": [
      "Nivel",
      "Para qué sirve",
      "Cuándo se hace"
    ],
    "rows": [
      [
        "Mensual",
        "Define qué se va a trabajar este mes, semana por semana.",
        "Una vez al mes"
      ],
      [
        "Semanal",
        "Reparte esos objetivos en los días de práctica.",
        "Un rato el fin de semana, para la semana que viene"
      ],
      [
        "Sesión",
        "Dice qué se hace en cada práctica y cuántos minutos dura cada bloque.",
        "Antes de cada práctica"
      ]
    ],
    "tips": [
      "Regla de oro: si el mes dice «pelota alta», en la sesión no tiene sentido entrenar el bloqueo de opción.",
      "No hace falta escribir lo que se hace todos los días. Escribe el énfasis: lo que quieres que se note esa semana.",
      "Si una fila no se trabaja, déjala en blanco.",
      "La caja amarilla «Ayuda memoria» te recuerda lo que escribiste en el nivel de arriba: en la semanal ves el mensual, y en la sesión ves la semanal. Toca un recuadro para copiarlo a la celda que estás editando.",
      "Cuando termines, usa «Enviar a revisión» para que la dirección técnica la vea.",
      "En el computador puedes moverte entre celdas con las flechas del teclado."
    ]
  },
  {
    "id": "men",
    "t": "Mensual",
    "intro": "Una columna por semana del mes. En cada fila escribe el énfasis de esa semana, en una frase corta.",
    "cols": [
      "Fila",
      "Qué escribir",
      "Ejemplo"
    ],
    "rows": [
      [
        "Saque, Recepción, Ataque, Defensa, Bloqueo",
        "El foco de esa semana en ese fundamento.",
        "Saque: «énfasis en saque flotado»"
      ],
      [
        "Armado (armadores) y Armado (todos)",
        "Armadores: lo que trabajan solo ellos. Todos: lo que trabaja el resto del grupo en armado.",
        "Armadores: «pelota alta a los extremos y B con centrales»"
      ],
      [
        "Táctica grupal",
        "Qué se trabaja en equipo: defensa, bloqueo, recepción, armado-ataque y volumen.",
        "Armado-ataque: «B con los centrales»"
      ],
      [
        "Prep. física y Kinesiología",
        "El foco físico del mes y el de la prevención.",
        "Prep. física: «fuerza de piernas». Kinesiología: «tobillo y hombro»"
      ],
      [
        "Grupales",
        "Charlas y actividades de equipo.",
        "«Almuerzo en el club»"
      ],
      [
        "Competencia",
        "Partidos, amistosos y torneos, con su día.",
        "«Amistoso vs. Club X, sábado»"
      ]
    ],
    "tips": [
      "Léelo también de arriba hacia abajo: si una semana trabajas pelota alta, el bloqueo de esa semana va en lectura.",
      "Cambia el énfasis cada semana. Así el mes avanza y no repite lo mismo."
    ]
  },
  {
    "id": "sem",
    "t": "Semanal",
    "intro": "Una columna por día de práctica. Aquí repartes lo del mes: no todo va todos los días.",
    "cols": [
      "Fila",
      "Qué escribir",
      "Ejemplo"
    ],
    "rows": [
      [
        "Objetivos técnicos",
        "Qué fundamento se trabaja cada día y con qué foco.",
        "Martes, Saque: «saque designado, muchas repeticiones»"
      ],
      [
        "Táctica grupal",
        "Qué situación de equipo se entrena ese día.",
        "Miércoles, Defensa: «defensa de diagonal»"
      ],
      [
        "Prep. física y Kinesiología (20 min)",
        "Qué se hace ese día en lo físico y en la prevención.",
        "«Pesas de piernas» y «protocolo de tobillo»"
      ],
      [
        "Horas del día",
        "Cuánto dura la práctica ese día.",
        "«1 h 30»"
      ],
      [
        "Grupales",
        "La charla o actividad de equipo del día.",
        "«Charla de objetivos»"
      ],
      [
        "Competencia",
        "El partido o amistoso del día.",
        "«Amistoso 18:00»"
      ]
    ],
    "tips": [
      "Reparte los objetivos del mes entre tus días. Si tienes pocos días, elige lo más importante.",
      "Al terminar, revisa que ningún fundamento haya quedado sin trabajar en la semana.",
      "Un día más liviano ayuda a que el equipo no llegue muy cansado al final de la semana."
    ]
  },
  {
    "id": "ses",
    "t": "Sesión",
    "intro": "Una columna por día. En cada bloque escribes los minutos y el ejercicio. Los bloques van en el orden en que se hacen en la práctica.",
    "cols": [
      "Bloque",
      "Qué es",
      "Ejemplo"
    ],
    "rows": [
      [
        "Técnica extra (al inicio)",
        "Repeticiones antes de partir, para quien llega temprano. Es opcional.",
        "10 min · «recepción extra»"
      ],
      [
        "Activación (entrada en calor)",
        "El calentamiento. Mejor ya con balón o con un juego.",
        "10 min · «polaco en mitad de cancha»"
      ],
      [
        "Activación con balón o trabajo técnico",
        "Un ejercicio técnico de un fundamento.",
        "15 min · «saque designado»"
      ],
      [
        "Sintético 1 y 2",
        "Ejercicios en grupo chico que juntan técnica y táctica.",
        "15 min · «defensa y armado con free ball»"
      ],
      [
        "Alta intensidad, Sin puntos, Con saque y con puntos, Bloqueo",
        "Los juegos globales. Alta intensidad: ritmo máximo. Sin puntos: se juega sin marcador. Con saque y con puntos: juego completo con marcador. Bloqueo: juego centrado en el bloqueo.",
        "20 min · «6 contra 6 con saque y puntos»"
      ],
      [
        "Técnica extra y GYM (al final)",
        "Repeticiones extra o gimnasio al terminar.",
        "15 min · «armadores: pelota alta»"
      ],
      [
        "Kinesiología",
        "Los 20 minutos finales: movilidad, fortalecimiento y estiramiento. Se abre con «Ver protocolo».",
        "20 min"
      ]
    ],
    "tips": [
      "Min: los minutos reales del bloque. El total debe calzar con el horario de la práctica.",
      "Ejercicio: un nombre corto y la indicación clave. Puedes elegirlo de la biblioteca o dibujarlo en la pizarra.",
      "Corta los bloques a los 20 minutos: después de eso suele bajar la calidad.",
      "Con «+ Agregar» sumas las filas que necesites. Las que no uses no hace falta llenarlas."
    ]
  },
  {
    "id": "mini",
    "t": "Minivóley",
    "intro": "Minivóley tiene su propia hoja de sesión: en vez de 6 contra 6 se juega con pocos niños y en canchas chicas, para que todos toquen más el balón.",
    "cols": [
      "Bloque",
      "Qué es",
      "Ejemplo"
    ],
    "rows": [
      [
        "Juego de activación",
        "Un juego corto para entrar en calor.",
        "8 min · «relevo del balón»"
      ],
      [
        "Juego con balón y Técnica jugada",
        "Lanzar, atrapar y aprender un gesto, siempre con un desafío o un blanco.",
        "10 min · «dedos a la canasta»"
      ],
      [
        "1 contra 1 y 2 contra 2",
        "Mucho contacto con el balón: buscar el espacio libre y ayudar al compañero.",
        "10 min · «los dos deben tocar el balón»"
      ],
      [
        "3 contra 3",
        "Aparecen los tres toques. Cancha de 12 × 4,5 m y red a 2,10 m.",
        "10 min · «tres toques valen doble»"
      ],
      [
        "4 contra 4",
        "El paso antes del vóley de 6. Cancha de 12 × 6 m y red a 1,80 m (hasta 9 años) o 2,00 m (9 a 12).",
        "12 min · «salimos en rombo»"
      ],
      [
        "Juego final y Vuelta a la calma",
        "Cerrar jugando y conversar sobre lo aprendido.",
        "5 min · «¿qué nos salió mejor hoy?»"
      ]
    ],
    "tips": [
      "No hace falta usar todos los juegos: elige uno o dos por sesión.",
      "Con menos niños por equipo hay más toques para cada uno. Si se arman filas, abre otra cancha.",
      "Cancha larga y angosta: se mueven adelante y atrás. Cancha corta y ancha: se mueven hacia los lados.",
      "Red más alta: el balón va más lento y el juego dura más. Red más baja: el juego es más rápido.",
      "Haz que los niños arbitren y anoten por turnos. Se explica la falta antes de cobrarla.",
      "Usa balones suaves y livianos, y premia lo que quieres enseñar: por ejemplo, el punto vale doble con tres toques."
    ]
  },
  {
    "id": "eva",
    "t": "Evaluación",
    "intro": "Se llena al terminar la práctica. Toma 2 minutos y ayuda a planificar la siguiente.",
    "cols": [
      "Campo",
      "Qué escribir",
      "Ejemplo"
    ],
    "rows": [
      [
        "Duración real",
        "Los minutos que de verdad duró.",
        "90"
      ],
      [
        "Deportistas presentes",
        "Cuántos entrenaron ese día.",
        "12"
      ],
      [
        "RPE de la sesión (0 a 10)",
        "Qué tan exigente fue. 0 es muy suave y 10 es el máximo.",
        "7"
      ],
      [
        "Aspectos positivos",
        "Lo que salió bien.",
        "«Buen ritmo, sin filas largas»"
      ],
      [
        "Aspectos por mejorar",
        "Lo que falló.",
        "«La recepción lateral falló»"
      ],
      [
        "Ejercicios que funcionaron",
        "Los que repetirías.",
        "«Butterfly de saque y recepción»"
      ],
      [
        "Modificaciones realizadas",
        "Lo que cambiaste sobre la marcha.",
        "«Sin 6 contra 6 por falta de jugadores»"
      ],
      [
        "Observaciones para la siguiente sesión",
        "Qué hacer distinto la próxima vez.",
        "«Repetir la B con centrales»"
      ]
    ],
    "tips": [
      "Habla de la tarea, no de la persona: «la recepción lateral falló», no «Juan recibe mal».",
      "No escribas datos personales de los deportistas (salud, familia). Para eso hay otros canales."
    ]
  }
];

export const TOUR: { t: string; x: string }[] = [
  {
    "t": "Tres niveles",
    "x": "Mensual, Semanal y Sesión. Del mes bajas a la semana y de la semana a cada práctica. Lo que escribes abajo debe tener lógica con lo de arriba."
  },
  {
    "t": "Crea una planificación",
    "x": "Con el botón de nueva planificación eliges Mensual, Semanal o Sesión. Empieza por la mensual."
  },
  {
    "t": "Mensual: el énfasis",
    "x": "Una columna por semana. En cada fila escribe el foco de esa semana, en una frase corta. Si una fila no se trabaja, déjala en blanco."
  },
  {
    "t": "Semanal: reparte por día",
    "x": "Aquí repartes lo del mes entre tus días de práctica. No todo va todos los días. Revisa que ningún fundamento quede sin trabajar."
  },
  {
    "t": "Sesión: bloques y minutos",
    "x": "Escribe los minutos y el ejercicio de cada bloque. Corta los bloques a los 20 minutos y revisa que el total calce con tu horario."
  },
  {
    "t": "Biblioteca y pizarra",
    "x": "En la Biblioteca hay ejercicios con dibujo y explicación paso a paso. Puedes elegirlos desde la celda o dibujar el tuyo en la pizarra."
  },
  {
    "t": "Enviar a revisión",
    "x": "Al terminar usa «Enviar a revisión»: la dirección técnica la ve, comenta y aprueba. Después de la práctica, llena la Evaluación. Puedes repetir este recorrido desde el botón «?»."
  }
];
