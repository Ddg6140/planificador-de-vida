import { aFecha, fechaLocal, diaDe, sumarDias, tituloDia, idDePagina, diasDe, marcado, cambiosHabito, mudanza, agruparTareas, agruparEventos, siguienteEvento } from './logica.js';

const NOTION = 'Notion', CALENDARIO = 'Google Calendar';
const TAREAS = 'aab7ae19-465c-4296-b6ce-5156cf22a806';
const HABITOS = 'f57ce88c-4b9a-4067-b32a-a992091cda36';
const AREA = { Gym: 'Salud', 'Dormir 7h+': 'Salud', 'Leer +20min': 'Personal', 'Práctica de algoritmos': 'Carrera', 'Sin gastos hormiga': 'Dinero', 'Impresion 3d': 'Personal' };
const LISTA = Object.keys(AREA);
const CONSULTA = 'notion-query-data-sources';
const CADA = 5 * 60_000;

const $ = id => document.getElementById(id);
const hoy = fechaLocal(new Date());
const semana = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6));
const estado = { dias: null, tareas: null };
const enCurso = new Map(); // último toque de cada casilla mientras Notion responde
const fallos = {}; // motivo por el que no se pudo leer cada sección
let mcp, relectura, cola = Promise.resolve(), escribiendo = 0;

function el(tag, props = {}, ...hijos) {
  const { data, ...resto } = props;
  const n = Object.assign(document.createElement(tag), resto);
  Object.assign(n.dataset, data);
  n.append(...hijos.filter(Boolean));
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
  if (clave) buscar(id, clave)?.focus({ preventScroll: true });
}
const buscar = (id, clave) => $(id).querySelector(`[data-k="${CSS.escape(clave)}"]`);
// Un botón deshabilitado o borrado deja el foco en <body>; si la persona ya está en otro lado, no se le quita.
const enfocar = (nodo, preventScroll = true) => { if (document.activeElement === document.body) nodo?.focus({ preventScroll }); };
const span = (textContent, className = '') => el('span', { textContent, className });
const grupo = (clase, titulo, items) => el('div', { className: `grupo ${clase}`.trim() }, el('h3', { textContent: titulo }), el('ul', {}, ...items));
const hueco = texto => el('p', { className: 'hueco', textContent: texto });
const enlace = (texto, url, k = url) => url?.startsWith('https://') ? el('a', { href: url, textContent: texto, data: { k } }) : el('span', { textContent: texto });

// ---------- Avisos ----------
// Los errores y «Deshacer» no caducan, y un éxito se suma al error que siga sin leer.
const NADA = { error: '', de: '', texto: '', deshacer: null };
const aviso = { ...NADA };
let reloj, origen;
function mostrar(cambios) {
  const { error, texto, deshacer } = Object.assign(aviso, cambios), fijo = error || deshacer;
  const boton = (nombre, alPulsar) => el('button', { textContent: nombre, data: { k: nombre }, onclick: () => { mostrar(NADA); alPulsar(); } });
  pintar('aviso', ...[
    (error || texto) && el('span', { textContent: `${error} ${texto}`.trim() }),
    deshacer && boton('Deshacer', deshacer),
    fijo && boton('Cerrar', () => origen?.focus({ preventScroll: true })),
  ].filter(Boolean));
  clearTimeout(reloj);
  if (texto && !fijo) reloj = setTimeout(mostrar, 10_000, NADA);
}
$('aviso').addEventListener('focusin', e => { if (!$('aviso').contains(e.relatedTarget)) origen = e.relatedTarget; });
const avisar = (texto, deshacer = null) => mostrar({ texto, deshacer });
const avisarError = (de, error, deshacer = null) => mostrar({ ...NADA, de, error, deshacer });
const resuelto = de => { if (aviso.de === de) mostrar({ de: '', error: '' }); }; // se logró lo que había fallado
function motivo(e, servicio) {
  if (['server_not_connected', 'server_not_found'].includes(e.code)) return `Conecta ${servicio} en los ajustes de Claude y recarga la página.`;
  if (e.code === 'needs_reauth') return `La sesión de ${servicio} caducó. Vuelve a conectarlo en los ajustes de Claude.`;
  if (['consent_required', 'approval_required', 'not_granted', 'blocked_by_policy'].includes(e.code)) return `Falta tu permiso para usar ${servicio}. Recarga la página y acéptalo.`;
  return `${servicio} no respondió. Intenta de nuevo en un momento.`;
}

// ---------- Hábitos ----------
const claveDe = (dia, h) => `${dia}|${h}`;
const valorDe = (dia, h) => enCurso.get(claveDe(dia, h))?.valor ?? marcado(estado.dias, dia, h);

function pintarHabitos() {
  // Si la tabla ya está, solo se cambian las marcas: rehacerla a medio clic lo perdería.
  const botones = $('habitos').querySelectorAll('button');
  for (const b of botones) b.ariaPressed = String(valorDe(...b.dataset.k.split('|')));
  if (botones.length) return contar();
  const cab = el('tr', {}, el('th', { scope: 'col', textContent: 'Hábito' }),
    ...semana.map(d => el('th', { scope: 'col', className: d === hoy ? 'hoy' : '', textContent: d === hoy ? 'Hoy' : tituloDia(d).split(' ').slice(0, 2).join('\n') })));
  const filas = LISTA.map(h => el('tr', { data: { area: AREA[h] } }, el('th', { scope: 'row' }, el('span', { textContent: h }), span('', 'cuenta')), ...semana.map(d =>
    el('td', { className: d === hoy ? 'hoy' : '' }, el('button', {
      ariaPressed: String(valorDe(d, h)), ariaLabel: `${h}, ${d === hoy ? 'hoy' : tituloDia(d)}`, data: { k: claveDe(d, h) },
      onclick: () => alternar(d, h),
    }, palomita())))));
  pintar('habitos', el('table', { className: 'semana' }, el('thead', {}, cab), el('tbody', {}, ...filas)));
  $('avance').replaceChildren(...LISTA.map(h => el('i', { data: { area: AREA[h] } })));
  contar();
}
function contar() {
  $('habitos').querySelectorAll('.cuenta').forEach((n, i) => { n.textContent = `${semana.filter(d => valorDe(d, LISTA[i])).length} de 7`; });
  [...$('avance').children].forEach((n, i) => n.classList.toggle('lleno', valorDe(hoy, LISTA[i])));
  resumir();
}
function alternar(dia, h) {
  const clave = claveDe(dia, h), valor = !valorDe(dia, h), toque = { valor };
  enCurso.set(clave, toque);
  pintarHabitos();
  // En fila: dos toques seguidos en un día sin fila crearían dos.
  cola = cola.then(async () => {
    try {
      if (!estado.dias.get(dia)?.[0].url) await buscarFila(dia);
      for (const c of cambiosHabito(estado.dias, dia, h, valor)) {
        if (c.crear) {
          estado.dias.set(dia, [{ ...c.crear, url: await crear(HABITOS, c.crear), nueva: true }]);
        } else {
          await actualizar(c.id, c.props);
          Object.assign(estado.dias.get(dia).find(f => idDePagina(f.url) === c.id), c.props);
        }
      }
      resuelto(clave);
    } catch (e) {
      avisarError(clave, `No se guardó «${h}». ${motivo(e, NOTION)}`);
    }
    if (enCurso.get(clave) === toque) enCurso.delete(clave);
    pintarHabitos();
  });
}
// La fila del día puede existir aunque no se haya leído: la creó Notion, otro dispositivo o esta página sin recibir su url.
async function buscarFila(dia) {
  for (let i = 0; i < 4; i++) {
    const r = await mcp.callTool(NOTION, CONSULTA, consultas.habitos, { cache: { refresh: true } });
    const filas = diasDe(r.payload.results).get(dia);
    if (filas) return estado.dias.set(dia, filas);
    if (!estado.dias.has(dia)) return;
    await new Promise(ok => setTimeout(ok, 800));
  }
  throw Error('La fila creada aún no aparece en la consulta');
}
function recibirHabitos(p) {
  if (enCurso.size) return; // se vuelve a consultar después del último guardado
  const dias = diasDe(p.results);
  // La consulta tarda en incluir la fila que acaba de crear esta página.
  for (const [dia, filas] of estado.dias ?? []) if (filas[0].nueva && !dias.has(dia)) dias.set(dia, filas);
  estado.dias = dias;
  pintarHabitos();
}

// ---------- Tareas ----------
function pintarTareas() {
  const g = agruparTareas(estado.tareas, hoy);
  const bloques = [['atrasadas', 'Atrasadas', g.atrasadas], ['hoy', 'Hoy', g.hoy], ['proximas', 'Próximas', g.proximas], ['sinfecha', 'Sin fecha', g.sinFecha]].filter(([, , l]) => l.length);
  pintar('tareas', ...(bloques.length
    ? bloques.map(([clase, n, l]) => grupo(clase, `${n} (${l.length})`, l.map(filaTarea)))
    : [hueco('No hay tareas pendientes. Escribe la siguiente tarea arriba.')]));
  resumir();
}
function filaTarea(t) {
  const id = idDePagina(t.url), titulo = t.Tarea || 'Sin título', area = t['Área'], fecha = diaDe(t['date:Fecha:start']), manana = sumarDias(hoy, 1);
  const prioridad = t.Prioridad && `Prioridad ${t.Prioridad.toLowerCase()}`;
  return el('li', { className: 'tarea', data: area && { area } },
    el('button', { className: 'hecha', ariaLabel: `Marcar como hecha: ${titulo}`, data: { k: `h${id}` }, onclick: e => cambiarTarea(e, t, { Estado: 'Hecha' }, { Estado: t.Estado ?? null }, 'Tarea hecha') }, palomita()),
    el('div', {}, enlace(titulo, t.url), el('small', {},
      area && span(area, 'area'), fecha && span(tituloDia(fecha)), prioridad && (t.Prioridad === 'Alta' ? el('b', { textContent: prioridad }) : span(prioridad)))),
    !fecha || fecha <= hoy ? el('button', {
      className: 'mover', textContent: 'Pasar a mañana', ariaLabel: `Pasar a mañana: ${titulo}`, data: { k: `m${id}` },
      onclick: e => cambiarTarea(e, t, ...mudanza(t, manana), 'Tarea movida a mañana'),
    }) : null);
}
async function cambiarTarea(ev, t, props, antes, texto) {
  const boton = ev.target.closest('button'), botones = () => [...$('tareas').querySelectorAll('.hecha')];
  const lugar = botones().indexOf(boton.closest('li').querySelector('.hecha'));
  boton.disabled = true;
  if (!await guardarTarea(t, props)) {
    boton.disabled = false;
    return enfocar(buscar('tareas', boton.dataset.k));
  }
  avisar(texto, async function deshacer() {
    if (await guardarTarea(t, antes, deshacer)) enfocar(buscar('tareas', `h${idDePagina(t.url)}`), false);
  });
  enfocar(botones()[Math.min(lugar, botones().length - 1)] ?? $('n-tarea'));
}
async function guardarTarea(t, props, deshacer) {
  try {
    await actualizar(idDePagina(t.url), props);
  } catch (e) {
    avisarError(t.url, `No se guardó el cambio. ${motivo(e, NOTION)}`, deshacer);
    return false;
  }
  resuelto(t.url);
  Object.assign(t, props);
  estado.tareas = estado.tareas.filter(x => x.url !== t.url).concat(t.Estado === 'Hecha' ? [] : t);
  pintarTareas();
  return true;
}
$('n-fecha').value = hoy;
$('nueva').addEventListener('submit', async ev => {
  ev.preventDefault();
  const tarea = $('n-tarea').value.trim(), fecha = $('n-fecha').value, boton = ev.submitter ?? ev.target.querySelector('button');
  if (!tarea) { $('n-tarea').focus(); return avisar('Escribe la tarea.'); }
  if (!mcp) return avisar('Todavía no hay conexión con Notion.');
  const props = { Tarea: tarea, Estado: 'Por hacer', Prioridad: $('n-prioridad').value, ...(fecha && { 'date:Fecha:start': fecha, 'date:Fecha:is_datetime': 0 }) };
  boton.disabled = true;
  $('n-tarea').value = ''; // antes de guardar: así no se borra lo que se escriba mientras tanto
  $('n-tarea').focus();
  try {
    const url = await crear(TAREAS, props);
    resuelto(tarea);
    avisar('Tarea agregada en Notion');
    if (url && estado.tareas) { estado.tareas.push({ ...props, url }); pintarTareas(); } else refrescar();
  } catch (e) {
    $('n-tarea').value ||= tarea;
    avisarError(tarea, `No se pudo confirmar «${tarea}». ${motivo(e, NOTION)} Revisa la lista antes de repetirla.`);
    refrescar();
  }
  boton.disabled = false;
});

// ---------- Agenda, objetivos y resumen ----------
function pintarAgenda(p) {
  const dias = agruparEventos(p.events ?? [], hoy);
  const reloj = iso => new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false });
  const hora = e => !e.start.dateTime ? 'Todo el día' : e.continua ? 'Continúa' : reloj(e.start.dateTime);
  const s = siguienteEvento(p.events ?? [], new Date()), dia = s && diaDe(s.start.dateTime);
  pintar('sigue', ...(s ? [enlace(s.summary || 'Sin título', s.htmlLink),
    el('time', { textContent: new Date(s.start.dateTime) <= new Date() ? 'Ahora mismo' : `${dia === hoy ? 'Hoy' : tituloDia(dia)}, ${reloj(s.start.dateTime)}` })]
    : [hueco('Nada con hora en los próximos 7 días.')]));
  pintar('agenda', ...(dias.length ? dias.map(d => grupo(d.dia === hoy ? 'hoy' : '', d.dia === hoy ? 'Hoy' : tituloDia(d.dia),
    d.eventos.map(e => el('li', { className: 'evento' }, el('time', { textContent: hora(e) }), enlace(e.summary || 'Sin título', e.htmlLink, d.dia + e.htmlLink))),
  )) : [hueco('No hay eventos en los próximos 7 días.')]));
}
function pintarObjetivos(p) {
  const orden = ['Principal', 'Alta', 'Media'], peso = o => orden.indexOf(o.Prioridad) + 1 || 9;
  const l = p.results.filter(o => o.Estado !== 'Logrado').sort((a, b) => peso(a) - peso(b));
  pintar('objetivos', l.length ? el('ul', {}, ...l.map(o => {
    const area = o['Área'], plazo = diaDe(o['date:Plazo:start']);
    return el('li', { className: o.Prioridad === 'Principal' ? 'principal' : '', data: area && { area } }, enlace(o.Objetivo || 'Sin título', o.url), el('small', {},
      area && span(area, 'area'),
      span(o['Próximo paso'] ? `Siguiente paso: ${o['Próximo paso']}` : 'Falta definir el próximo paso.'),
      plazo && span(`${plazo < hoy ? 'Plazo vencido' : 'Plazo'}: ${tituloDia(plazo)} ${plazo.slice(0, 4)}`, plazo < hoy ? 'atrasada' : '')));
  })) : hueco('No hay objetivos abiertos.'));
}
function resumir() {
  const partes = [];
  if (estado.dias) partes.push(`${LISTA.filter(h => valorDe(hoy, h)).length} de ${LISTA.length} hábitos hoy`);
  if (estado.tareas) {
    const g = agruparTareas(estado.tareas, hoy);
    partes.push(`${g.hoy.length} ${g.hoy.length === 1 ? 'tarea' : 'tareas'} para hoy`, `${g.atrasadas.length} ${g.atrasadas.length === 1 ? 'atrasada' : 'atrasadas'}`);
  }
  const texto = [partes.length && `${partes.join(', ')}.`, ...new Set(Object.values(fallos)), (enCurso.size || escribiendo) && 'Guardando…'].filter(Boolean).join(' ');
  if (texto && $('resumen').textContent !== texto) $('resumen').textContent = texto;
}

// ---------- Conexión ----------
// Las consultas por vista no gastan el cupo compartido de Notion; las de modo rows o sql sí.
// shortcut: 100 filas por vista, contando las tareas hechas; paginar con next_cursor al acercarse
const vista = (bd, v, page_size = 100) => ({ data: { mode: 'view', view_url: `https://app.notion.com/p/${bd}?v=${v}`, page_size } });
const consultas = {
  habitos: vista('9f209de3d3a7436ba92da3f6b64c151c', '40edab72892b8108b7be000ce3b5363a', 21), // «Historial», lo más reciente primero
  tareas: vista('73b12fb8ed7f48dbad785abc941b09f3', 'a398299b0f954ed182eb151603c09c20'),
  objetivos: vista('433dab72892b813fae45d19053093209', '433dab72892b81fc8b59000cc1e6c08f'),
  agenda: { startTime: `${hoy}T00:00:00`, endTime: `${sumarDias(hoy, 7)}T00:00:00`, orderBy: 'startTime', pageSize: 100 },
};
async function escribir(herramienta, args) {
  escribiendo++;
  resumir();
  try {
    return await mcp.callTool(NOTION, herramienta, args);
  } finally {
    escribiendo--;
    resumir();
    // También tras un error: Notion pudo guardar aunque la respuesta fallara. Se espera porque la consulta va unos segundos por detrás.
    clearTimeout(relectura);
    relectura = setTimeout(refrescar, 5000);
  }
}
const actualizar = (page_id, properties) => escribir('notion-update-page', { page_id, command: 'update_properties', properties });
const crear = async (data_source_id, properties) => (await escribir('notion-create-pages', { parent: { data_source_id }, pages: [{ properties }] }))?.payload?.pages?.[0]?.url;
const refrescar = () => mcp.invalidate(NOTION, CONSULTA).catch(() => {});

function vigilar(id, servicio, herramienta, pinta) {
  let hayDatos = false;
  mcp.watchTool(servicio, herramienta, consultas[id], ev => {
    if (ev.type === 'data') {
      hayDatos = true;
      delete fallos[id];
      pinta(ev.result.payload);
    } else if (!hayDatos || !ev.error.retryable) { // si se puede reintentar, se conserva lo último que se leyó
      hayDatos = false;
      fallos[id] = motivo(ev.error, servicio);
      pintar(id, hueco(fallos[id]));
      if (id === 'agenda') pintar('sigue', hueco('Sin datos de la agenda.'));
    }
    resumir();
  }, { refetchInterval: CADA });
}

const fechaLarga = aFecha(hoy).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
$('titulo').textContent = fechaLarga[0].toUpperCase() + fechaLarga.slice(1);
let avisado = false;
function alDia() {
  if (document.hidden || enCurso.size || escribiendo || fechaLocal(new Date()) === hoy) return;
  if (!$('n-tarea').value) return location.reload();
  if (!avisado) avisarError('día', 'Ya es otro día. La página se actualizará cuando agregues o borres la tarea que estás escribiendo.');
  avisado = true;
}
document.addEventListener('visibilitychange', alDia);
setInterval(alDia, 60_000);

mcp = await window.claude?.use('mcp') ?? null;
if (!mcp) {
  $('resumen').textContent = 'Abre esta página en claude.ai con Notion y Google Calendar conectados para ver tus datos.';
  for (const id of [...Object.keys(consultas), 'sigue']) pintar(id, hueco('Sin conexión.'));
} else {
  vigilar('habitos', NOTION, CONSULTA, recibirHabitos);
  vigilar('tareas', NOTION, CONSULTA, p => { estado.tareas = p.results.filter(t => t.Estado !== 'Hecha'); pintarTareas(); });
  vigilar('objetivos', NOTION, CONSULTA, pintarObjetivos);
  vigilar('agenda', CALENDARIO, 'list_events', pintarAgenda);
}
