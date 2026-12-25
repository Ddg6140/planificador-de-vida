import { aFecha, fechaLocal, sumarDias, tituloDia, idDePagina, diasDe, marcado, cambiosHabito, mudanza, agruparTareas, agruparEventos } from './logica.js';

const NOTION = 'Notion', CALENDARIO = 'Google Calendar';
const TAREAS = 'aab7ae19-465c-4296-b6ce-5156cf22a806';
const HABITOS = 'f57ce88c-4b9a-4067-b32a-a992091cda36';
const OBJETIVOS = '433dab72-892b-815d-ab70-000b272c893c';
const LISTA = ['Gym', 'Dormir 7h+', 'Leer +20min', 'Práctica de algoritmos', 'Sin gastos hormiga', 'Impresion 3d'];
const CONSULTA = 'notion-query-data-sources';
const CADA = 5 * 60_000;

const $ = id => document.getElementById(id);
const hoy = fechaLocal(new Date());
const semana = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6));
const estado = { dias: null, tareas: null };
const enCurso = new Map(); // valor pedido por casilla mientras Notion responde
let mcp, cola = Promise.resolve();

function el(tag, props = {}, ...hijos) {
  const { data, ...resto } = props;
  const n = Object.assign(document.createElement(tag), resto);
  Object.assign(n.dataset, data);
  n.append(...hijos.filter(h => h != null));
  return n;
}
function palomita() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(s.namespaceURI, 'path');
  p.setAttribute('d', 'M5 12.5l4.5 4.5L19 7.5');
  s.append(p);
  return s;
}
// Redibujar no debe quitarle el foco a quien navega con teclado.
function pintar(id, ...nodos) {
  const caja = $(id), clave = caja.contains(document.activeElement) && document.activeElement.dataset.k;
  caja.replaceChildren(...nodos);
  caja.removeAttribute('aria-busy');
  if (clave) caja.querySelector(`[data-k="${CSS.escape(clave)}"]`)?.focus();
}
const hueco = texto => el('p', { className: 'hueco', textContent: texto });
const enlace = (texto, url) => url?.startsWith('https://') ? el('a', { href: url, textContent: texto }) : el('span', { textContent: texto });

let reloj;
function avisar(texto, deshacer) {
  clearTimeout(reloj);
  $('aviso').replaceChildren(el('span', { textContent: texto }));
  if (deshacer) $('aviso').append(el('button', { textContent: 'Deshacer', onclick: () => { $('aviso').replaceChildren(); deshacer(); } }));
  reloj = setTimeout(() => $('aviso').replaceChildren(), 10_000);
}
function motivo(e, servicio) {
  if (['server_not_connected', 'server_not_found'].includes(e.code)) return `Conecta ${servicio} en los ajustes de Claude y recarga la página.`;
  if (e.code === 'needs_reauth') return `La sesión de ${servicio} caducó. Vuelve a conectarlo en los ajustes de Claude.`;
  if (['consent_required', 'approval_required', 'not_granted', 'blocked_by_policy'].includes(e.code)) return `Falta tu permiso para usar ${servicio}. Recarga la página y acéptalo.`;
  return `${servicio} no respondió. Intenta de nuevo en un momento.`;
}

// ---------- Hábitos ----------
const claveDe = (dia, h) => `${dia}|${h}`;
const valorDe = (dia, h) => enCurso.get(claveDe(dia, h)) ?? marcado(estado.dias, dia, h);

function pintarHabitos() {
  const cab = el('tr', {}, el('th', { scope: 'col', textContent: 'Hábito' }),
    ...semana.map(d => el('th', { scope: 'col', className: d === hoy ? 'hoy' : '', textContent: d === hoy ? 'Hoy' : tituloDia(d).split(' ').slice(0, 2).join('\n') })));
  const filas = LISTA.map(h => el('tr', {}, el('th', { scope: 'row', textContent: h }), ...semana.map(d =>
    el('td', { className: d === hoy ? 'hoy' : '' }, el('button', {
      ariaPressed: String(valorDe(d, h)), ariaLabel: `${h}, ${d === hoy ? 'hoy' : tituloDia(d)}`, data: { k: claveDe(d, h) },
      onclick: () => alternar(d, h),
    }, palomita())))));
  pintar('habitos', el('table', { className: 'semana' }, el('thead', {}, cab), el('tbody', {}, ...filas)));
  resumir();
}
function alternar(dia, h) {
  const clave = claveDe(dia, h), valor = !valorDe(dia, h);
  enCurso.set(clave, valor);
  pintarHabitos();
  // En fila: dos toques seguidos en un día sin fila crearían dos.
  cola = cola.then(async () => {
    try {
      for (const c of cambiosHabito(estado.dias, dia, h, valor)) {
        if (c.crear) {
          await crear(HABITOS, c.crear);
          if (!await leerFilaNueva(dia)) return avisar('Guardado en Notion. La fila del día tarda en aparecer; recarga antes de cambiarla.');
        } else {
          await actualizar(c.id, c.props);
          Object.assign(estado.dias.get(dia).find(f => idDePagina(f.url) === c.id), c.props);
        }
      }
    } catch (e) {
      avisar(`No se guardó «${h}». ${motivo(e, NOTION)}`);
    }
    if (enCurso.get(clave) === valor) enCurso.delete(clave);
    pintarHabitos();
  });
}
// La fila recién creada puede tardar en aparecer en la consulta.
async function leerFilaNueva(dia) {
  for (let i = 0; i < 4; i++) {
    const r = await mcp.callTool(NOTION, CONSULTA, consultas.habitos, { cache: { refresh: true } }).catch(() => null);
    const dias = r && diasDe(r.payload.results);
    if (dias?.has(dia)) { estado.dias = dias; return true; }
    await new Promise(ok => setTimeout(ok, 800));
  }
  return false;
}

// ---------- Tareas ----------
function pintarTareas() {
  const g = agruparTareas(estado.tareas, hoy);
  const bloques = [['Atrasadas', g.atrasadas], ['Hoy', g.hoy], ['Próximas', g.proximas], ['Sin fecha', g.sinFecha]].filter(([, l]) => l.length);
  pintar('tareas', ...(bloques.length
    ? bloques.flatMap(([n, l]) => [el('h3', { textContent: `${n} (${l.length})`, className: n === 'Atrasadas' ? 'atrasada' : '' }), el('ul', {}, ...l.map(filaTarea))])
    : [hueco('No hay tareas pendientes. Escribe la siguiente arriba.')]));
  resumir();
}
function filaTarea(t) {
  const id = idDePagina(t.url), fecha = t['date:Fecha:start']?.slice(0, 10), manana = sumarDias(hoy, 1);
  const datos = [fecha && tituloDia(fecha), t.Prioridad && `Prioridad ${t.Prioridad.toLowerCase()}`, t['Área']].filter(Boolean).join(' · ');
  return el('li', { className: 'tarea' },
    el('button', { className: 'hecha', ariaLabel: `Marcar como hecha: ${t.Tarea}`, data: { k: `h${id}` }, onclick: e => cambiarTarea(e, t, { Estado: 'Hecha' }, { Estado: t.Estado }, 'Tarea hecha') }, palomita()),
    el('div', {}, enlace(t.Tarea || 'Sin título', t.url), el('small', { textContent: datos })),
    !fecha || fecha <= hoy ? el('button', {
      className: 'mover', textContent: 'Pasar a mañana', ariaLabel: `Pasar a mañana: ${t.Tarea}`, data: { k: `m${id}` },
      onclick: e => cambiarTarea(e, t, ...mudanza(t, manana), 'Tarea movida a mañana'),
    }) : null);
}
async function cambiarTarea(ev, t, props, antes, texto) {
  const boton = ev.target.closest('button');
  boton.disabled = true;
  if (!await guardarTarea(t, props)) return void (boton.disabled = false);
  avisar(texto, () => guardarTarea({ ...t, ...props }, antes));
}
async function guardarTarea(t, props) {
  try {
    await actualizar(idDePagina(t.url), props);
  } catch (e) {
    avisar(`No se guardó el cambio. ${motivo(e, NOTION)}`);
    return false;
  }
  const nueva = { ...t, ...props };
  estado.tareas = estado.tareas.filter(x => x.url !== t.url).concat(nueva.Estado === 'Hecha' ? [] : nueva);
  pintarTareas();
  return true;
}
$('n-fecha').value = hoy;
$('nueva').addEventListener('submit', async ev => {
  ev.preventDefault();
  const tarea = $('n-tarea').value.trim(), fecha = $('n-fecha').value, boton = ev.submitter ?? ev.target.querySelector('button');
  if (!tarea) return;
  if (!mcp) return avisar('Todavía no hay conexión con Notion.');
  boton.disabled = true;
  try {
    await crear(TAREAS, { Tarea: tarea, Estado: 'Por hacer', Prioridad: $('n-prioridad').value, ...(fecha && { 'date:Fecha:start': fecha, 'date:Fecha:is_datetime': 0 }) });
    $('n-tarea').value = '';
    $('n-tarea').focus();
    avisar('Tarea agregada en Notion');
    refrescar();
  } catch (e) {
    avisar(`No se agregó la tarea. ${motivo(e, NOTION)}`);
  }
  boton.disabled = false;
});

// ---------- Agenda, objetivos y resumen ----------
function pintarAgenda(p) {
  const dias = agruparEventos(p.events ?? [], hoy);
  const hora = e => e.start.dateTime ? new Date(e.start.dateTime).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false }) : 'Todo el día';
  pintar('agenda', ...(dias.length ? dias.flatMap(d => [
    el('h3', { textContent: d.dia === hoy ? 'Hoy' : tituloDia(d.dia) }),
    el('ul', {}, ...d.eventos.map(e => el('li', { className: 'evento' }, el('time', { textContent: hora(e) }), enlace(e.summary || 'Sin título', e.htmlLink)))),
  ]) : [hueco('No hay eventos en los próximos 7 días.')]));
}
function pintarObjetivos(p) {
  const orden = ['Principal', 'Alta', 'Media'];
  const l = p.results.filter(o => o.Estado !== 'Logrado').sort((a, b) => orden.indexOf(a.Prioridad) - orden.indexOf(b.Prioridad));
  pintar('objetivos', l.length ? el('ul', {}, ...l.map(o => {
    const plazo = o['date:Plazo:start']?.slice(0, 10);
    return el('li', {}, enlace(o.Objetivo || 'Sin título', o.url),
      el('small', { textContent: o['Próximo paso'] ? `Sigue: ${o['Próximo paso']}` : 'Falta definir el próximo paso.' }),
      plazo ? el('small', { className: plazo < hoy ? 'atrasada' : '', textContent: `${plazo < hoy ? 'Plazo vencido' : 'Plazo'}: ${tituloDia(plazo)} ${plazo.slice(0, 4)}` }) : null);
  })) : hueco('No hay objetivos abiertos.'));
}
function resumir() {
  const partes = [];
  if (estado.dias) partes.push(`${LISTA.filter(h => valorDe(hoy, h)).length} de ${LISTA.length} hábitos hoy`);
  if (estado.tareas) {
    const g = agruparTareas(estado.tareas, hoy);
    partes.push(`${g.hoy.length} ${g.hoy.length === 1 ? 'tarea' : 'tareas'} para hoy`, `${g.atrasadas.length} ${g.atrasadas.length === 1 ? 'atrasada' : 'atrasadas'}`);
  }
  const texto = partes.join(', ') + '.';
  if (partes.length && $('resumen').textContent !== texto) $('resumen').textContent = texto;
}

// ---------- Conexión ----------
// shortcut: hasta 100 filas por consulta, paginar con next_cursor si hay más tareas abiertas
const filas = (id, extra) => ({ data: { mode: 'rows', data_source_url: `collection://${id}`, limit: 100, ...extra } });
const filtro = f => ({ type: 'group', operator: 'and', filters: [{ type: 'property', ...f }] });
const consultas = {
  habitos: filas(HABITOS, { filter: filtro({ property: 'Fecha', propertyType: 'date', operator: 'date_is_on_or_after', value: { type: 'exact', value: semana[0] } }) }),
  tareas: filas(TAREAS, { filter: filtro({ property: 'Estado', propertyType: 'status', operator: 'status_is_not', value: { type: 'is_option', value: 'Hecha' } }) }),
  objetivos: filas(OBJETIVOS),
  agenda: { startTime: `${hoy}T00:00:00`, endTime: `${sumarDias(hoy, 7)}T00:00:00`, orderBy: 'startTime', pageSize: 100 },
};
const actualizar = (page_id, properties) => mcp.callTool(NOTION, 'notion-update-page', { page_id, command: 'update_properties', properties });
const crear = (data_source_id, properties) => mcp.callTool(NOTION, 'notion-create-pages', { parent: { data_source_id }, pages: [{ properties }] });
const refrescar = () => mcp.invalidate(NOTION, CONSULTA).catch(() => {});

function vigilar(id, servicio, herramienta, pinta) {
  let hayDatos = false;
  mcp.watchTool(servicio, herramienta, consultas[id], ev => {
    if (ev.type === 'data') { hayDatos = true; return pinta(ev.result.payload); }
    if (hayDatos && ev.error.retryable) return; // se conserva lo último que se leyó
    hayDatos = false;
    pintar(id, el('p', { className: 'hueco', textContent: motivo(ev.error, servicio) }));
  }, { refetchInterval: CADA });
}

const fechaLarga = aFecha(hoy).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
$('titulo').textContent = fechaLarga[0].toUpperCase() + fechaLarga.slice(1);
document.addEventListener('visibilitychange', () => { if (!document.hidden && fechaLocal(new Date()) !== hoy) location.reload(); });

mcp = await window.claude?.use('mcp') ?? null;
if (!mcp) {
  $('resumen').textContent = 'Abre esta página en claude.ai con Notion y Google Calendar conectados para ver tus datos.';
  for (const id of Object.keys(consultas)) pintar(id, hueco('Sin conexión.'));
} else {
  vigilar('habitos', NOTION, CONSULTA, p => { if (!enCurso.size) { estado.dias = diasDe(p.results); pintarHabitos(); } });
  vigilar('tareas', NOTION, CONSULTA, p => { estado.tareas = p.results; pintarTareas(); });
  vigilar('objetivos', NOTION, CONSULTA, pintarObjetivos);
  vigilar('agenda', CALENDARIO, 'list_events', pintarAgenda);
}
