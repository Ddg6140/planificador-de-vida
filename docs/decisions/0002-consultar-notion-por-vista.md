# ADR-0002: Consultar Notion por vista en lugar de por filas o SQL

## Estado
Propuesto (falta que lo apruebe quien usa el planificador)

## Fecha
2026-12-26

## Contexto
La página lee las bases de Notion con la herramienta de consulta. Esa herramienta admite tres modos: «rows», «sql» y «view». Los modos «rows» y «sql» gastan un cupo compartido de la cuenta, que se agotó en un día de pruebas. El modo «view» no lo gasta y devuelve el mismo formato de filas.

## Decisión
Todas las consultas usan el modo «view» con la vista de cada base (hábitos, tareas, objetivos). La agenda sigue consultando Google Calendar por su propia herramienta. No se usa «rows» ni «sql».

## Alternativas
- **Modo «rows» o «sql»:** tienen filtros, pero gastan el cupo compartido. Si se agota, la página deja de leer.
- **Filtros en la propia vista de Notion:** la vista limita lo que la página recibe. Cambiar una vista en Notion cambia lo que muestra la página, sin tocar el código.

## Consecuencias
- Cada vista devuelve como máximo 100 filas (hábitos: 21), contando las tareas hechas. La página no pagina: lo que no cabe no aparece.
- Las vistas se identifican por su identificador en `app.js`. Si se borra o renombra una vista en Notion, la consulta falla.
- Las filas omiten propiedades vacías; el código las trata como ausentes.
- Hasta 5 segundos después de una escritura, una consulta puede devolver la versión anterior. La página vuelve a consultar y corrige.
