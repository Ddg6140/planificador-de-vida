# Planificador de vida

Página que reúne hábitos, tareas, agenda y objetivos. Usa las bases de Notion y Google Calendar que ya existen; ver [ADR-0001](docs/decisions/0001-notion-como-unica-base.md).

| Comando | Para qué |
|---|---|
| `npm install` | Instalar las herramientas de prueba |
| `npm test` | Pruebas en Chromium (`CHROME_PATH` si está en otra ruta) |
| `python3 -m http.server 8123` | Ver `demo.html` con datos inventados |

- `logica.js`: fechas, agrupación y qué escribir en Notion. Sin red ni DOM.
- `app.js`: conexión y pantalla.
- `test/falso.js`: Notion y Calendar de mentira.
- `docs/manual/manual.html`: manual visual.

`demo.html` es `index.html` más `test/falso.js`; si cambias uno, cambia el otro.
