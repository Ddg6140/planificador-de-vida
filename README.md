# Planificador de vida

Página que reúne hábitos, tareas, agenda y objetivos en una sola pantalla. Se marca con un toque y guarda en las bases de Notion y en Google Calendar que ya existen de quien la abre. Ver [SPEC.md](SPEC.md) para el comportamiento y los límites, y [docs/decisions/](docs/decisions/) para las decisiones de diseño.

## Diseño

Tablero de paneles redondeados sobre un fondo con tono, en claro y oscuro.

- **Cabecera:** tarjeta amarilla con la fecha, el resumen del día y el avance (un segmento por hábito; se colorea si está hecho hoy). Junto a ella, la tarjeta oscura **Sigue** con el evento en curso o el siguiente.
- **Hábitos:** siete días, de seis días atrás a hoy. Cada fila es un hábito con su cuenta («N de 7») y el color de su área. Amarillo = hoy; rojo = atrasado.
- **Tareas:** Atrasadas (en rojo suave), Hoy, Próximas y Sin fecha. Formulario de alta arriba.
- **Agenda de 7 días** y **Objetivos** en la columna derecha.
- **Color por área:** cada área tiene un tono (Salud, Personal, Carrera, Escuela, Dinero) que se usa en puntos, casillas, etiquetas y avance.
- **Anchos:** dos columnas desde 861 px; una columna por debajo. Los hábitos pasan de tabla a lista apilada cuando su sección tiene menos de 560 px.

## Archivos

- `logica.js`: fechas, agrupación de tareas y eventos, cambios que escribir en Notion. Sin red ni DOM.
- `app.js`: conexión con Notion y Calendar, y pantalla. Aquí están los nombres de las propiedades de Notion.
- `estilo.css`, `index.html`: diseño y estructura.
- `demo.html`: `index.html` más `test/falso.js`, con datos inventados. Si cambias uno, cambia el otro.
- `test/falso.js`: Notion y Calendar de mentira, en memoria.
- `docs/manual/manual.html`: manual visual de la pantalla, con capturas en `docs/manual/capturas/`.

## Tablero sin Notion

`tablero/` es una página aparte e independiente, con un menú de cuatro secciones (Inicio, Pendientes, Hábitos y Metas) y los datos guardados en el almacén propio de la página en claude.ai (capacidad `db`, colección `cosas`, solo para su dueño). Fuera de claude.ai se abre con datos de ejemplo y no guarda. Pruebas en `test/tablero.test.js`.

## Comandos

| Comando | Para qué |
|---|---|
| `npm install` | Instalar las herramientas de prueba |
| `npm test` | Pruebas en Chromium (`CHROME_PATH` si está en otra ruta) |
| `python3 -m http.server 8123` | Ver `demo.html` con datos inventados en http://localhost:8123/demo.html |

La página real solo funciona dentro de claude.ai con los conectores de Notion y Google Calendar activos; ver [ADR-0001](docs/decisions/0001-notion-como-unica-base.md).
