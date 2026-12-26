// Todo es una «cosa»: tarea {fecha, hora, hecha: día}, hábito {dias: {día: true}} o meta {avance}.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
const aFecha = dia => new Date(dia + 'T12:00:00'); // mediodía: inmune al cambio de horario
const mas = (dia, n) => { const d = aFecha(dia); d.setDate(d.getDate() + n); return iso(d); };
const texto = (dia, o) => aFecha(dia).toLocaleDateString('es-MX', o).replace(',', '');
const mayus = s => s[0].toUpperCase() + s.slice(1);
const PALOMA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const LAPIZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg>';
const FLECHA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const LUEGO = 'luego';

let hoy = iso(new Date()), dia = hoy, cosas = null, col = null, ejemplo = false, error = '';

// ---------- Pantalla ----------
const de = tipo => [...cosas].filter(([, c]) => c.tipo === tipo).sort((a, b) => (a[1].creada ?? 0) - (b[1].creada ?? 0));
const delDia = d => de('tarea').filter(([, c]) =>
  d === LUEGO ? c.fecha > mas(hoy, 6) : c.fecha === d || (d === hoy && (c.hecha === hoy || (!c.hecha && c.fecha < hoy))))
  .sort(([, a], [, b]) => !!a.hecha - !!b.hecha || a.fecha.localeCompare(b.fecha) || (a.hora || '99').localeCompare(b.hora || '99'));
function racha(dias = {}) {
  let n = 0, d = dias[hoy] ? hoy : mas(hoy, -1); // hoy sin marcar todavía no la rompe
  for (; dias[d]; d = mas(d, -1)) n++;
  return n;
}
// Solo toca lo que cambió, y devuelve el foco del teclado al mismo botón.
function pon(id, html) {
  const n = $(id);
  if (n.pintado === html) return;
  const k = n.contains(document.activeElement) && document.activeElement.dataset.k;
  n.innerHTML = n.pintado = html;
  if (k) n.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
}
function pintar() {
  $('fecha').textContent = mayus(texto(hoy, { weekday: 'long', day: 'numeric', month: 'long' }));
  pon('nota', error ? esc(error) : ejemplo ? `<span>Estos son datos de ejemplo: puedes tocar todo, pero nada se guarda.</span>${col ? '<button class="fuerte" data-a="empezar" data-k="empezar">Empezar con los míos</button>' : ''}` : '');
  if (!cosas) return error && pon('frase', 'Sin datos por ahora.');
  const lista = delDia(hoy), habitos = de('habito');
  const hechas = lista.filter(([, c]) => c.hecha).length + habitos.filter(([, c]) => c.dias?.[hoy]).length;
  const total = lista.length + habitos.length, faltan = total - hechas, largo = 2 * Math.PI * 44;
  pon('frase', !total ? 'Tu día está libre.' : faltan ? `Te ${faltan === 1 ? 'falta 1 cosa' : `faltan ${faltan} cosas`} para completar tu día.` : 'Completaste todo lo de hoy.');
  const sigue = lista.find(([, c]) => !c.hecha && c.fecha === hoy && c.hora >= new Date().toTimeString().slice(0, 5))?.[1];
  pon('sigue', sigue ? `Sigue: ${esc(sigue.nombre)}, a las ${esc(sigue.hora)}` : '');
  pon('anillo', total ? `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/>${hechas ? `<circle cx="50" cy="50" r="44" stroke-dasharray="${largo}" stroke-dashoffset="${largo * (1 - hechas / total)}"/>` : ''}</svg><div><b>${hechas} de ${total}</b><span>hechas</span></div>` : '');

  const quedan = lista.length - lista.filter(([, c]) => c.hecha).length, sinHacer = habitos.filter(([, c]) => !c.dias?.[hoy]), metas = de('meta');
  const grupo = (v, titulo, nota, l, fila) => `<a href="#${v}" data-k="r${v}"><h2>${titulo}${FLECHA}</h2><p>${nota}</p><ul>${l.slice(0, 5).map(([, c]) => `<li data-area="${esc(c.area)}"><span>${esc(c.nombre)}</span>${fila(c)}</li>`).join('')}${l.length > 5 ? `<li>y ${l.length - 5} más</li>` : ''}</ul></a>`;
  pon('resumen', grupo('pendientes', 'Pendientes', `${quedan} por hacer hoy`, lista.filter(([, c]) => !c.hecha), c => c.fecha < hoy ? '<b class="tarde">Atrasada</b>' : `<b>${esc(c.hora)}</b>`)
    + grupo('habitos', 'Hábitos', `${sinHacer.length} por marcar hoy`, sinHacer, () => '')
    + grupo('metas', 'Metas', `${metas.length} en marcha`, metas, c => `<b>${+c.avance || 0}%</b><span class="barra"><i style="width:${+c.avance || 0}%"></i></span>`));
  $('n-pendientes').textContent = quedan || '';
  $('n-habitos').textContent = sinHacer.length || '';

  const chip = (v, a, b) => `<button data-a="dia" data-v="${v}" data-k="d${v}" aria-pressed="${dia === v}">${a}<b>${b}</b><i class="${delDia(v).some(([, c]) => !c.hecha) ? 'hay' : ''}"></i></button>`;
  pon('dias', Array.from({ length: 7 }, (_, i) => mas(hoy, i)).map((d, i) => chip(d, i ? mayus(texto(d, { weekday: 'short' })) : 'Hoy', aFecha(d).getDate())).join('') + chip(LUEGO, 'Luego', '+'));
  $('t-dia').textContent = dia === hoy ? 'Pendientes de hoy' : dia === LUEGO ? 'Más adelante' : mayus(texto(dia, { weekday: 'long', day: 'numeric' }));
  pon('tareas', delDia(dia).map(([id, c]) => {
    const tarde = !c.hecha && c.fecha < hoy;
    return `<li data-area="${esc(c.area)}" class="${c.hecha ? 'hecha' : ''}"><button class="check" data-a="tarea" data-v="${id}" data-k="t${id}" aria-pressed="${!!c.hecha}" aria-label="${esc(c.nombre)}">${PALOMA}</button>
      <button class="abrir" data-a="editar" data-v="${id}" data-k="e${id}"><b>${esc(c.nombre)}</b>${c.hora ? `<span class="hora">${esc(c.hora)}</span>` : ''}<span class="area">${esc(c.area)}</span>${tarde ? `<span class="tarde">Atrasada: era el ${texto(c.fecha, { weekday: 'short', day: 'numeric' })}</span>` : dia === LUEGO ? `<span>${texto(c.fecha, { day: 'numeric', month: 'long' })}</span>` : ''}</button>
      ${!c.hecha && dia === hoy ? `<button class="corto" data-a="manana" data-v="${id}" data-k="m${id}" aria-label="Pasar a mañana: ${esc(c.nombre)}">Mañana</button>` : ''}</li>`;
  }).join('').replace(/^(.+)$/s, '<ul>$1</ul>') || '<p class="vacio">No hay nada para este día.</p>');

  const siete = Array.from({ length: 7 }, (_, i) => mas(hoy, i - 6));
  pon('habitos', habitos.map(([id, c]) => {
    const n = siete.filter(d => c.dias?.[d]).length, r = racha(c.dias);
    return `<li data-area="${esc(c.area)}"><button class="habito" data-a="habito" data-v="${id}" data-k="h${id}" aria-pressed="${!!c.dias?.[hoy]}"><b>${esc(c.nombre)}</b><span>${c.dias?.[hoy] ? PALOMA : ''}${r > 1 ? `${r} días seguidos` : `${n} de 7 días`}</span><span class="siete" aria-hidden="true">${siete.map(d => `<i class="${c.dias?.[d] ? 'si' : ''}"></i>`).join('')}</span></button><button class="lapiz" data-a="editar" data-v="${id}" data-k="e${id}" aria-label="Editar ${esc(c.nombre)}">${LAPIZ}</button></li>`;
  }).join('').replace(/^(.+)$/s, '<ul>$1</ul>') || '<p class="vacio">Agrega un hábito y márcalo aquí cada día.</p>');
  pon('metas', de('meta').map(([id, c]) => `<li data-area="${esc(c.area)}"><button class="meta" data-a="editar" data-v="${id}" data-k="e${id}"><b>${esc(c.nombre)}</b><strong>${+c.avance || 0}%</strong><span class="barra"><i style="width:${+c.avance || 0}%"></i></span></button></li>`)
    .join('').replace(/^(.+)$/s, '<ul>$1</ul>') || '<p class="vacio">Agrega una meta y mueve su avance cuando progreses.</p>');
}

// ---------- Guardado ----------
let reloj;
function avisar(t, deshacer) {
  clearTimeout(reloj);
  $('aviso').replaceChildren(...(t ? [Object.assign(document.createElement('span'), { textContent: t })] : []));
  for (const [n, f] of t ? [...(deshacer ? [['Deshacer', deshacer]] : []), ['Cerrar']] : []) $('aviso').append(Object.assign(document.createElement('button'), { textContent: n, onclick: () => { avisar(); f?.(); } }));
}
const colas = {}; // una escritura a la vez por cosa
// op: 'set' (todo), 'update' (mezcla) o 'delete'. El almacén muestra el cambio al instante y lo retira si falla.
function guardar(id, op, datos, listo, deshacer) {
  if (ejemplo) {
    const c = cosas.get(id);
    if (op === 'delete') cosas.delete(id);
    else cosas.set(id, op === 'set' ? datos : { ...c, ...datos, ...(datos.dias && { dias: { ...c.dias, ...datos.dias } }) });
    pintar();
    if (listo) avisar(listo, deshacer);
    return;
  }
  colas[id] = (colas[id] ?? Promise.resolve()).then(() => col.doc(id)[op](datos)).then(
    () => { if (listo) avisar(listo, deshacer); },
    e => avisar(e.code === 'quota_exceeded' ? 'No se guardó: el almacén está lleno. Borra algo e intenta de nuevo.' : 'No se guardó el último cambio. Revisa tu conexión e intenta de nuevo.'));
}

// ---------- Acciones ----------
const acciones = {
  nuevo: tipo => abrir({ tipo }),
  editar: id => abrir({ id, tipo: cosas.get(id).tipo }),
  dia: v => { dia = v; pintar(); },
  tarea: id => guardar(id, 'update', { hecha: cosas.get(id).hecha ? '' : hoy }),
  habito: id => guardar(id, 'update', { dias: { [hoy]: !cosas.get(id).dias?.[hoy] } }),
  manana: id => { const { fecha } = cosas.get(id); guardar(id, 'update', { fecha: mas(hoy, 1) }, 'Pasó a mañana.', () => guardar(id, 'update', { fecha })); },
  empezar: () => { ejemplo = false; cosas = new Map(); dia = hoy; avisar(); pintar(); guardar('inicio', 'set', { tipo: 'inicio' }); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b || (!cosas && b.dataset.a !== 'dia')) return;
  alDia();
  if (b.dataset.a !== 'editar' && b.dataset.a !== 'tarea' && b.dataset.a !== 'habito' && b.dataset.a !== 'manana' || cosas.has(b.dataset.v)) acciones[b.dataset.a](b.dataset.v);
});

let ficha = null; // lo que se está creando o editando
const NOMBRES = { tarea: ['Nuevo pendiente', 'Editar pendiente'], habito: ['Nuevo hábito', 'Editar hábito'], meta: ['Nueva meta', 'Editar meta'] };
function abrir({ id, tipo, valores }) {
  const c = valores ?? cosas.get(id) ?? { fecha: dia === LUEGO ? mas(hoy, 7) : dia };
  ficha = { id, tipo, dias: { ...c.dias } };
  $('f-titulo').textContent = NOMBRES[tipo][id ? 1 : 0];
  for (const n of $('f').querySelectorAll('[data-de]')) n.hidden = n.dataset.de !== tipo;
  $('f-nombre').value = c.nombre ?? '';
  $('f-fecha').value = c.fecha ?? '';
  $('f-fecha').required = tipo === 'tarea';
  $('f-hora').value = c.hora ?? '';
  $('f-area').value = c.area ?? 'Personal';
  $('f-avance').value = c.avance ?? 0;
  $('f-pct').textContent = $('f-avance').value + '%';
  $('f-borrar').hidden = !id;
  $('f-dias').innerHTML = Array.from({ length: 7 }, (_, i) => mas(hoy, i - 6)).map(d => `<button type="button" data-d="${d}" aria-pressed="${!!c.dias?.[d]}" aria-label="${texto(d, { weekday: 'long', day: 'numeric' })}">${mayus(texto(d, { weekday: 'short' }))}<br>${aFecha(d).getDate()}</button>`).join('');
  if (!$('ficha').open) $('ficha').showModal();
}
const leer = () => ({
  nombre: $('f-nombre').value.trim(), area: $('f-area').value,
  ...(ficha.tipo === 'tarea' && { fecha: $('f-fecha').value, hora: $('f-hora').value }),
  ...(ficha.tipo === 'meta' && { avance: +$('f-avance').value }),
  ...(ficha.tipo === 'habito' && { dias: ficha.dias }),
});
$('f-avance').oninput = e => { $('f-pct').textContent = e.target.value + '%'; };
$('f-dias').onclick = e => { const b = e.target.closest('button'); if (b) b.ariaPressed = String(ficha.dias[b.dataset.d] = b.ariaPressed !== 'true'); };
$('f-cerrar').onclick = () => $('ficha').close();
$('ficha').onclose = () => { ficha = null; };
$('f-borrar').onclick = () => {
  const { id } = ficha, c = structuredClone(cosas.get(id));
  $('ficha').close();
  if (c) guardar(id, 'delete', undefined, `Se borró «${c.nombre}».`, () => guardar(id, 'set', c));
};
$('f').onsubmit = e => {
  const v = leer();
  if (!v.nombre) { e.preventDefault(); $('f-nombre').value = ''; return $('f-nombre').reportValidity(); }
  if (ficha.id) guardar(ficha.id, 'update', v);
  else guardar(crypto.randomUUID(), 'set', { tipo: ficha.tipo, creada: Date.now(), ...v });
};

// ---------- Menú ----------
function ver(ev) {
  const v = ['pendientes', 'habitos', 'metas'].find(x => '#' + x === location.hash) ?? 'inicio';
  for (const n of document.querySelectorAll('[data-vista]')) n.hidden = n.dataset.vista !== v;
  for (const a of document.querySelectorAll('nav a')) a.ariaCurrent = a.hash === '#' + v ? 'page' : null;
  if (!ev) return;
  scrollTo(0, 0);
  document.querySelector(`[data-vista=${v}] h1`).focus({ preventScroll: true });
}
addEventListener('hashchange', ver);
ver();

// ---------- Arranque ----------
function alDia() {
  const d = iso(new Date());
  if (d === hoy) return;
  if (dia === hoy || dia < d) dia = d;
  hoy = d;
}
setInterval(() => { alDia(); pintar(); }, 60_000);
document.addEventListener('visibilitychange', () => { alDia(); pintar(); });

function ejemplos() {
  const t = (nombre, area, n, hora = '', hecha = '') => ({ tipo: 'tarea', nombre, area, fecha: mas(hoy, n), hora, hecha });
  const h = (nombre, area, ...atras) => ({ tipo: 'habito', nombre, area, dias: Object.fromEntries(atras.map(n => [mas(hoy, -n), true])) });
  const m = (nombre, area, avance) => ({ tipo: 'meta', nombre, area, avance });
  return new Map([
    t('Entregar reporte de laboratorio', 'Escuela', -2), t('Clase de redes', 'Escuela', 0, '18:00'), t('Pagar el teléfono', 'Dinero', 0), t('Llamar a mamá', 'Personal', 0, '', hoy),
    t('Cita con el dentista', 'Salud', 1, '10:30'), t('Actualizar el currículum', 'Carrera', 3), t('Estudiar para el parcial', 'Escuela', 4, '16:00'), t('Renovar la credencial', 'Personal', 12),
    h('Gimnasio', 'Salud', 0, 1, 2, 3, 5), h('Dormir 7 horas', 'Salud', 1, 2, 4), h('Leer 20 minutos', 'Personal', 0, 1, 3), h('Sin gastos hormiga', 'Dinero', 1, 2, 3, 4, 5, 6),
    m('Conseguir una pasantía', 'Carrera', 35), m('Leer 12 libros', 'Personal', 60), m('Ahorrar para la laptop', 'Dinero', 80),
  ].map((c, i) => [`ej${i}`, { creada: i, ...c }]));
}
function verEjemplo() { ejemplo = true; cosas = ejemplos(); pintar(); }

async function empezar(antes) {
  pintar();
  const db = await window.claude?.use('db') ?? null;
  if (!db) return verEjemplo();
  col = db.collection('cosas');
  const FALLO = 'No puedo leer tus datos en este momento. Sigo intentando.';
  const espera = setTimeout(() => { error = FALLO; pintar(); }, 10_000);
  col.onSnapshot(s => {
    if (!s.metadata.fromCache) { clearTimeout(espera); error = ''; }
    if (s.empty) {
      if (s.metadata.fromCache || ejemplo) return; // vacío sin confirmar no significa que no haya nada
      if (!cosas) return verEjemplo();
    }
    if (!s.empty) ejemplo = false;
    cosas = new Map(s.docs.map(d => [d.id, d.data()]));
    pintar();
    if (antes?.ficha) { abrir(antes.ficha); antes = null; }
  }, () => { clearTimeout(espera); error = 'Se perdió la conexión con tus datos. Recarga la página.'; pintar(); });
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ficha ? { ficha: { id: ficha.id, tipo: ficha.tipo, valores: leer() } } : {});
hot?.ready ? hot.ready(empezar) : empezar(hot?.data);
