# Especificación: planificador de vida, V1

Estado: supuestos míos, sin aprobar todavía.

## Objetivo
Ver el día en una pantalla y registrar un hábito con un toque.

## Criterios de éxito
- [x] Un toque marca o desmarca un hábito de los últimos 7 días, aunque falte la fila de ese día.
- [x] Las tareas atrasadas aparecen primero; se completan, se pasan a mañana y se puede deshacer.
- [x] Si Notion falla, la casilla vuelve a su valor y se explica qué hacer.
- [x] Funciona a 360 px, en claro y oscuro, sin violaciones de axe ni pa11y.
- [ ] Escritura comprobada contra el Notion real.

## Fuera de esta versión
Dinero, crear eventos, editar objetivos, estadísticas largas y avisos.

## Límites
- Nunca borrar filas ni guardar datos personales en el código.
- Preguntar antes de cambiar el esquema de Notion.
