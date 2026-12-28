# Murano Performance · Planificación de entrenamientos

App del club Murano Performance (Puerto Montt) para planificar los entrenamientos de voleibol. Sigue el diseño y el orden de la app original del club: planificación mensual y de cada sesión, con los colores por área, la biblioteca de ejercicios y la pizarra. Suma plantel, asistencia, wellness por link para las jugadoras, calendario y análisis. Se instala en el celular (PWA), funciona sin conexión y comparte los datos entre los entrenadores del club con Firebase.

Todo es gratuito: React + TypeScript en el cliente y Firebase (plan Spark, sin tarjeta) para cuentas y datos compartidos.

---

## Qué tiene

| Sección | Qué hace |
|---|---|
| **Inicio** | Seis tarjetas de acceso (categoría, planificar, pizarra, calendario, wellness y ajustes), con la próxima sesión y los días de la semana en la de planificar, estadísticas y wellness del día con alertas. Debajo, las planificaciones en listas: categoría → mes → semana (una fila por día, con ejercicios, hora y minutos). El menú ⋮ de cada fila permite repetir la sesión la próxima semana o eliminarla. |
| **Planificaciones** | Mensual (una columna por semana y acceso directo a cada día) y sesión (bloques con uno o más ejercicios, cada uno con sus minutos y su dibujo; «En la cancha» para dirigirla desde el celular con cronómetro; totales de cancha y del día, aviso si supera el horario). Objetivos técnicos y tácticos que la sesión hereda de la mensual, «Ayuda memoria», revisión y aprobación del supervisor, edición solo por el entrenador a cargo y quienes autorice, evaluación posterior a la sesión, plantillas, repetir la próxima semana, duplicar, exportar e importar (también desde la app anterior). |
| **Biblioteca** | Ejercicios base del club y los que suben los entrenadores, con buscador (sin importar tildes y con sinónimos), filtros, ficha completa y dibujo. Se insertan en la sesión con un toque, partiendo por los del bloque. |
| **Calendario** | Eventos del club o de cada categoría (campeonatos, amistosos, reuniones…) y las sesiones planificadas. Según el horario del club, marca los entrenamientos que todavía no tienen sesión. Desde un día vacío se crea la sesión o el evento. |
| **Plantel y asistencia** | Plantel por categoría, asistencia por sesión que parte con todos presentes (se marca solo a quien falta) con RPE opcional, planilla de 30/90 días y carga (sRPE). |
| **Wellness** | Link por WhatsApp antes de entrenar: cada jugadora escribe su nombre (o lo elige si está en el plantel) y responde el formulario de wellness del club (horas y calidad de sueño, fatiga, dolor, estrés, ánimo, molestias y preparación). El cuerpo técnico ve quién falta, promedios y alertas. También autoevaluación y opinión del entrenamiento. |
| **Partidos** | Plan de juego de cada partido: ficha, rotaciones del rival según su armador, atacantes con sus direcciones, vista de cancha para el celular, PDF para la charla y evaluación. Las rotaciones y los atacantes se pueden llenar con archivos .dvw del rival. |
| **Estadística** | Importa partidos scouteados en DataVolley (archivos .dvw): puntos, saque, recepción, ataque y bloqueo por jugador, side-out y break por rotación, ataque por zona y por combinación, evolución del marcador y acumulado de la temporada del equipo. |
| **Análisis** | Minutos planificados y ejecutados por semana (con su número sobre cada barra), presentes y RPE tomados de la asistencia, carga (minutos × RPE), minutos por fundamento según cada ejercicio, distribución de contenidos y cumplimiento de objetivos. |
| **Ajustes** | Club y categorías, código de invitación, entrenadores con rol (supervisor, entrenador, kinesiólogo) y categorías asignadas, tema, respaldo. **Horario:** días, horas y cancha de cada categoría, con fechas de inicio y término; se escribe a mano o se pega como texto, y de ahí sale la hora y la cancha de cada sesión nueva. |

## Cómo se guardan los datos

- **Acceso de prueba:** botón en la pantalla de entrada que arma un club ficticio (`src/data/demoData.ts`) para conocer la app sin cuenta. Vive en la pestaña, no toca Firebase ni los datos del dispositivo, y se borra al salir.
- **Modo local (sin cuenta):** ya no se ofrece al entrar; sigue para quien guardó algo así y para una copia sin Firebase configurado. Todo queda en el dispositivo (IndexedDB). La app pide al navegador almacenamiento persistente para que Safari/Chrome no lo borren por falta de uso.
- **Modo nube (con cuenta):** Firestore con caché local. Se puede trabajar sin señal y se sincroniza al volver. El club es **uno solo**, Murano Puerto Montt: desde la app no se crean ni se borran clubes. Los entrenadores crean su cuenta y se unen con el **código de invitación**; los administradores les asignan rol y categorías. Cada uno edita sus planificaciones; las de otro, solo si ese entrenador lo autoriza. Solo los administradores aprueban.
- **Respaldo:** en Ajustes se exporta un `.json` con todo el equipo. Con cuenta, al importarlo se agrega al club lo que falte, sin pisar nada; sin cuenta, se crea un club nuevo. Lo importado pasa por una función de limpieza antes de guardarse.
- **Datos de la app anterior (Supabase):** en Ajustes, el supervisor los carga desde los archivos exportados. Los pasos están en [docs/traer-datos-de-supabase.md](docs/traer-datos-de-supabase.md).
- **Revisión:** lo que un entrenador envía a revisión aparece en el inicio de los administradores, de cualquier categoría; si le piden cambios, le aparece a él.
- **Wellness:** las encuestas del día se cierran solas al terminar su fecha (se pueden reabrir). Crear o cerrar un link necesita internet.
- Si dos entrenadores editan **la misma sesión al mismo tiempo**, gana el último cambio guardado. La asistencia se guarda aparte de la sesión, así que tomar lista y editar el plan a la vez no se pisan.

---

## Desarrollo

Requisitos: Node 20 o superior.

```powershell
npm install
npm run dev
```

Abre `http://localhost:5173`. Sin archivo `.env` funciona en modo local.

Otros comandos:

```powershell
npm run typecheck   # verificación de tipos
npm run build       # genera la carpeta dist/ lista para publicar
npm run preview     # sirve dist/ para probar el modo sin conexión
```

---

## Activar la sincronización (Firebase, gratis)

1. Entrá a <https://console.firebase.google.com> y creá un proyecto (podés desactivar Google Analytics).
2. **Authentication → Comenzar → Correo electrónico/contraseña → Habilitar.**
   - Recomendado: en *Authentication → Configuración → Acciones del usuario* dejá desactivada la verificación obligatoria de correo; el envío de correos del plan gratuito tiene un límite bajo por hora.
3. **Firestore Database → Crear base de datos →** modo producción, ubicación cercana (por ejemplo `europe-west` o `me-central` para Qatar).
4. **Configuración del proyecto → Tus apps → Web (`</>`)**, registrá la app y copiá los valores de `firebaseConfig`.
5. Copiá `.env.example` como `.env` y completá los valores.
6. Publica las reglas de seguridad (archivo `firestore.rules`). Cada vez que cambie ese archivo hay que volver a publicarlo:
   - Opción simple: en *Firestore → Reglas*, pegá el contenido de `firestore.rules` y tocá *Publicar*.
   - Opción por consola: ver "Publicar en Firebase Hosting" más abajo.
7. `npm run build` y publicá la carpeta `dist/`.

> Las claves de Firebase de una app web no son secretas: viajan al navegador de todas formas. La seguridad la dan las **reglas de Firestore**, que solo dejan ver un equipo a sus miembros y exigen el código vigente para unirse.

## Publicar

La app es estática (carpeta `dist/`) y usa rutas relativas, así que funciona en la raíz de un dominio o en una subcarpeta.

### Opción A: Firebase Hosting (la que se usa)

La app está publicada en **https://murano-voley.web.app** (mismo proyecto de Firebase, gratis, con HTTPS). Para subir una versión nueva:

```powershell
npm run deploy
```

Eso compila y sube solo la app (`firebase deploy --only hosting`). La herramienta de Firebase ya está instalada en el proyecto y apunta a `murano-voley` (archivo `.firebaserc`). La primera vez en otro computador hay que iniciar sesión con `npx firebase login`. Las reglas de Firestore se publican aparte, desde la consola o con `npx firebase deploy --only firestore:rules`.

### Opción B: Netlify Drop (sin instalar nada)

1. `npm run build`
2. Arrastrá la carpeta `dist/` a <https://app.netlify.com/drop>.
3. Si usás la nube, agregá el dominio de Netlify en *Firebase → Authentication → Dominios autorizados*.

### Instalar en el celular

- **Android (Chrome):** abrir la dirección → menú ⋮ → *Instalar aplicación*.
- **iPhone (Safari):** abrir la dirección → botón Compartir → *Agregar a pantalla de inicio*. Instalada, Safari conserva mejor los datos locales.

---

## Estructura del código

```
src/
  data/         modelo, backends (local IndexedDB / nube Firestore), estadísticas, respaldo, plantillas
  components/   UI base, modal, avisos, cancha SVG, pizarra, navegación
  screens/      una pantalla por sección (Inicio, Semana, Sesión, Plantel, …)
  i18n/         textos en español e inglés
  styles/       tokens de diseño, componentes, pantallas, pizarra, impresión
firestore.rules reglas de seguridad de la base de datos
```

## Pendiente de probar

- Celulares reales (iOS y Android): dibujo con el dedo, instalación y guardado.
- Sincronización con un proyecto de Firebase real (el código de nube está escrito pero no se pudo probar sin un proyecto).
- Impresión en distintos navegadores.
