# ADR-0003: Diseño de tablero con color por área

## Estado
Propuesto (falta que lo apruebe quien usa el planificador)

## Fecha
2026-12-26

## Contexto
La pantalla anterior no destacaba el día de hoy ni mostraba a qué área pertenecía cada hábito o tarea. Hacía falta una jerarquía visual clara para leer el estado del día de un vistazo.

## Decisión
- **Paneles** redondeados (20 px) sobre un fondo con tono.
- **Cabecera** en una tarjeta amarilla con fecha, resumen y avance; la tarjeta oscura **Sigue** va junto a ella.
- **Amarillo solo para hoy**: la columna de hoy, el grupo Hoy de tareas y la cabecera.
- **Un color por área**, tomado de los colores de Notion para cada área (Salud, Personal, Carrera, Escuela, Dinero). Se usa en el punto de cada hábito, las casillas marcadas, el círculo y la etiqueta de cada tarea, y el segmento de avance si está hecho hoy.
- **Rojo** solo para lo atrasado: grupo Atrasadas, plazos vencidos.
- Hábitos: tabla si la sección tiene al menos 560 px; si no, lista apilada.
- Claro y oscuro con las mismas reglas; los colores de área tienen versión clara y oscura.

## Alternativas
- **Diseño anterior con fondo verde:** queda sin efecto; ya no es el diseño vigente.
- **Un solo color de acento para todo:** no permite ver a qué área pertenece cada hábito o tarea.

## Consecuencias
- Hay que mantener la lista de áreas en `estilo.css` (`[data-area=…]`) y en `app.js` (mapa de hábitos a área). Un área nueva sin estilo se ve sin color.
- Medido con datos inventados en Chromium: sin violaciones de axe de 320 a 1440 px. No se ha probado en teléfono real ni con lector de pantalla.
- Los colores de área dependen de la paleta de Notion; si Notion cambia un tono, el color de la página no cambia sola.
