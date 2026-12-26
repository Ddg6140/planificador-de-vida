# Especificación: planificador de vida, V1

Estado: supuestos míos, sin aprobar todavía.

## Objetivo
Ver el día en una pantalla y registrar un hábito con un toque.

## Criterios de éxito
- [x] Un toque marca o desmarca un hábito de los últimos 7 días, aunque falte la fila de ese día (comprobado con datos falsos).
- [x] Las tareas atrasadas aparecen primero; se completan, se pasan a mañana y se puede deshacer (comprobado con datos falsos).
- [x] Si Notion falla, la casilla vuelve a su valor y se explica qué hacer (comprobado con datos falsos).
- [x] Sin violaciones de axe de 320 a 1440 px, en claro y oscuro (comprobado con Chromium y datos falsos). No se ha pasado pa11y.
- [x] Guardar un hábito y crear la fila del día, comprobado contra el Notion real.
- [ ] Completar, pasar a mañana y crear tareas contra el Notion real: no comprobado. La forma de la respuesta de crear una página no está confirmada.

## Comportamiento

### Hábitos
- Un toque marca o desmarca el hábito del día. Si la página no tiene la fila del día, la crea antes de guardar. Dos toques seguidos en un día sin fila no crean dos filas.
- Desmarcar pone `__NO__` en las filas que estaban marcadas. No se borra ninguna fila.
- Cada hábito muestra «N de 7»: días marcados de los últimos siete, contando hoy.
- Si un día tiene dos filas, marcar toca la primera y desmarcar toca las que estaban marcadas.

### Tareas
- Grupos: Atrasadas, Hoy, Próximas y Sin fecha. Atrasadas primero.
- Una tarea está atrasada si su fin (o su inicio, si no tiene fin) es anterior a hoy. Una tarea de varios días sigue en Hoy mientras está en curso.
- Orden dentro de cada grupo: fecha, y luego prioridad Alta, Media, Baja.
- Las tareas en Hecha no se muestran.
- **Completar** cambia el estado a Hecha. Aparece «Deshacer».
- **Pasar a mañana** (solo en tareas sin fecha, de hoy o atrasadas) mueve la fecha a mañana:
  - Conserva la hora si la tarea la tenía.
  - Conserva la duración: si tiene fin, el fin corre los mismos días que el inicio.
  - «Deshacer» restaura la fecha de inicio y el fin originales.
- **Nueva tarea:** texto obligatorio (si está vacío, avisa «Escribe la tarea.»). Prioridad Media y fecha de hoy por defecto. Si la confirmación falla, el texto vuelve al campo y el aviso pide revisar la lista antes de repetir.

### Agenda
- Muestra los siete días desde hoy. Cada día, primero los eventos de todo el día y luego por hora.
- Un evento de varios días aparece en cada día visible del rango. El fin de un evento de todo el día es exclusivo: acabar a medianoche no ocupa el día siguiente.
- En los días posteriores al inicio, los eventos con hora muestran «Continúa» en lugar de la hora.
- Eventos que terminaron antes de hoy o empiezan después de hoy+6 no aparecen.
- **Sigue** muestra el evento con hora que está en curso o el siguiente (los de todo el día no compiten). Si no hay ninguno, dice «Nada con hora en los próximos 7 días.»

### Objetivos
- Se ocultan los logrados. Orden: Principal, Alta, Media y el resto.
- Muestra el próximo paso, o «Falta definir el próximo paso.». Si el plazo ya pasó, sale como «Plazo vencido» en rojo.

### Avisos
- Los avisos simples (por ejemplo, «Tarea agregada en Notion») desaparecen a los 10 segundos.
- Los errores y «Deshacer» no caducan: quedan hasta el siguiente aviso o hasta pulsar «Cerrar».
- Un éxito no reemplaza un error sin leer: se muestran juntos. Un error se quita solo cuando se logra lo que había fallado.

### Lecturas y escrituras
- Las consultas usan modo «view» de Notion, que no gasta el cupo compartido de las consultas por filas o SQL.
- Cada cambio se guarda en cola, uno detrás de otro. Mientras haya guardados, el resumen dice «Guardando…».
- Tras escribir, se vuelve a consultar una vez, 5 segundos después de la última escritura.
- Los datos se revisan cada 5 minutos (agenda, hábitos, tareas y objetivos).

### Cambio de día
- La página revisa la fecha cada 60 segundos y al volver a la pestaña.
- Si es otro día y no hay guardados pendientes ni texto escrito en el formulario, la página se recarga.
- Si hay texto escrito, no se recarga; avisa una vez: «Ya es otro día…».

## Diseño
Ver [README.md](README.md#diseño). Decisión en [ADR-0003](docs/decisions/0003-tablero-con-color-por-area.md).

## Fuera de esta versión
Dinero, crear eventos, editar objetivos, estadísticas largas, recordatorios y notificaciones.

## Límites conocidos
- **100 filas por vista**, contando las tareas hechas. Las consultas no paginan. Las tareas que no caben no aparecen. La vista de hábitos toma las 21 filas más recientes; si hay más de 21 (por ejemplo, días con dos filas), los días más antiguos de la semana pueden faltar.
- **Medianoche:** hasta 60 segundos después de medianoche, un toque aún va al día anterior, porque el día se fija al cargar la página.
- **Cerrar la página con guardados pendientes los pierde.** La cola no se guarda en ningún sitio.
- **Una llamada que nunca responde** detiene la cola: se ve «Guardando…» fijo y la página no se recarga al cambiar de día.
- **Notion guardó pero la respuesta falló:** la casilla se corrige sola a los 5 segundos y el aviso «No se guardó» queda hasta cerrarlo.
- **Nombres fijos:** los nombres de propiedades y opciones de Notion (por ejemplo, el hábito «Impresion 3d») están escritos en `app.js`. Renombrar algo en Notion obliga a cambiar el código.
- **Hora sin marca de fecha y hora:** si Notion trae hora en una tarea pero no marca `is_datetime`, mover la tarea pierde la hora. No está comprobado con Notion real.
- **Textos y pantalla:** no probado en teléfono real, Safari, Firefox ni con lector de pantalla. Las fuentes de Google se cargan desde su servicio; sin conexión, la página usa la letra del sistema.
- **Dependencia de claude.ai:** solo funciona dentro de claude.ai, con los conectores de Notion y Google Calendar activos.

## Límites (decisiones)
- Nunca borrar filas ni guardar datos personales en el código.
- Preguntar antes de cambiar el esquema de Notion.
