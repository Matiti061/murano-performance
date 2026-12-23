# Traer los datos de la app anterior

La app anterior guardaba todo en Supabase. La actual usa Firebase, que es la base compartida del club.
Estos pasos copian las planificaciones, los ejercicios y el calendario de una a la otra.
En Supabase no se borra ni se cambia nada.

## 1. Sacar los datos (quien tiene la cuenta de Supabase)

1. Entra a <https://supabase.com/dashboard> y abre el proyecto de la app de Murano.
2. En el menú de la izquierda, abre **SQL Editor** y crea una consulta nueva.
3. Pega esto y ejecútalo. Solo lee:

   ```sql
   select json_build_object(
     'plans',         (select json_agg(t) from plans t),
     'exercises',     (select json_agg(t) from exercises t),
     'events',        (select json_agg(t) from events t),
     'plan_status',   (select json_agg(t) from plan_status t),
     'plan_comments', (select json_agg(t) from plan_comments t)
   )::text as respaldo;
   ```

4. Sale una sola fila. En los resultados, usa la opción de exportar o descargar como **CSV**.
5. Manda ese archivo por privado a quien administra el club en la app.

**Si algo falla**

- _«relation … does not exist»_: esa tabla no se llegó a crear. Borra su línea y ejecuta de nuevo (la última línea no lleva coma al final).
- _La consulta es demasiado grande o no termina_: exporta cada tabla por separado como CSV (`plans`, `exercises`, `events`, `plan_status` y `plan_comments`). La app acepta varios archivos.

**Cuidado con el archivo**

- No lo abras y guardes con Excel: corta los textos largos y se pierden planificaciones.
- Trae correos de los entrenadores. No lo subas a este repositorio, que es público.
- No borres el proyecto de Supabase hasta revisar que todo llegó bien.

## 2. Cargarlos en la app (supervisor o quien creó el club)

Conviene que antes cada entrenador cree su cuenta en la app y se una al club, así sus planificaciones quedan a su nombre.

1. En la app, entra a **Ajustes → Cargar datos de la app anterior** y elige el archivo.
2. Revisa el resumen: qué se carga y qué no.
3. Elige a qué categoría va cada una que no coincida, y quién queda a cargo de las planificaciones de cada correo.
4. Toca **Probar con una**, ábrela y revísala.
5. Si está bien, toca **Cargar**.

Se puede repetir sin duplicar: lo que ya está cargado no se toca.

## Qué llega y qué no

| Llega | No llega |
| --- | --- |
| Planificaciones mensuales y sesiones, con sus dibujos | Planificaciones anuales (la app ya no usa ese nivel) |
| Plantillas | Lo que estaba en la papelera y las planificaciones vacías |
| Estado de revisión y observaciones | Fotos adjuntas y documentos |
| Ejercicios de la biblioteca | Kinesiología |
| Eventos del calendario | Encuestas y sus respuestas |

- Las planificaciones más antiguas, que juntaban mes, semana y sesiones, se separan en una mensual y una por sesión.
- Lo escrito en las semanales se suma a la mensual, en la columna de esa semana y con el día adelante («Martes: …»). La app ya no tiene planificación semanal.
- Las que no tienen fecha quedan como plantillas de su categoría.
