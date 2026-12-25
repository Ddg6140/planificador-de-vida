# ADR-0001: Notion como única base de datos

## Estado
Propuesto (falta que lo apruebe quien usa el planificador)

## Fecha
2026-12-25

## Contexto
Las tareas, hábitos y objetivos ya viven en Notion y la agenda en Google Calendar. Notion crea por su cuenta la fila de hábitos de cada día, por la mañana, y a veces falta alguna.

## Decisión
La página lee y escribe directamente en esas bases mediante los conectores de quien la abre. No guarda copia propia.

## Alternativas
- **Supabase:** más control, pero obliga a sincronizar dos bases y a gestionar el acceso.
- **Guardar en el navegador:** no pasa de un dispositivo a otro.

## Consecuencias
- Solo funciona dentro de claude.ai y con ambos conectores activos.
- Los nombres de las propiedades de Notion están escritos en `app.js`; renombrar un hábito allá obliga a cambiarlo aquí.
- Si la página crea la fila del día antes que Notion, ese día queda con dos filas. `cambiosHabito` lo tolera; no borra ninguna.
