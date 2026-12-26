import { expect } from '@esm-bundle/chai';
import { db, events, escrituras, falla, ajustes, vigias, mcp } from './falso.js';
import { fechaLocal, sumarDias, tituloDia } from '../logica.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const pausa = ms => new Promise(r => setTimeout(r, ms));
const espera = async (f, veces = 100) => { for (let i = 0; i < veces; i++) { if (f()) return; await pausa(20); } throw Error('no ocurrió: ' + f); };
const hoy = fechaLocal(new Date()), d = n => sumarDias(hoy, n);
const celda = (n, h) => $(`[data-k="${d(n)}|${h}"]`), boton = h => celda(0, h);
const HAB = 'f57ce88c-4b9a-4067-b32a-a992091cda36', TAR = 'aab7ae19-465c-4296-b6ce-5156cf22a806';
const filas = n => db[HAB].filter(f => f['date:Fecha:start'] === d(n));
const sinFila = async n => { db[HAB] = db[HAB].filter(f => f['date:Fecha:start'] !== d(n)); await mcp.invalidate(); };
const agenda = async (...lista) => { events.splice(0, Infinity, ...lista); await mcp.invalidate(); };
const aviso = () => $('#aviso').textContent, resumen = () => $('#resumen').textContent;
const guardado = () => espera(() => !resumen().includes('Guardando…'));
const soltar = async () => { await espera(() => ajustes.retener.length); ajustes.retener.shift()(); };
const cerrar = () => $$('#aviso button').find(b => b.textContent === 'Cerrar')?.click();
const agregar = texto => { $('#n-tarea').value = texto; $('#nueva').requestSubmit(); };
const hechas = () => $$('#tareas .hecha');
const enviado = () => espera(() => !$('#nueva button').disabled);
const hay = s => !!$(s);
// Los nodos se comparan con sí o no: si fallara una aserción sobre el nodo, el informe se colgaría.
const conFoco = nodo => expect(document.activeElement === nodo, 'el foco está donde se espera').to.equal(true);
const real = window.setTimeout;
// Adelanta las esperas largas de la página (releer a los 5 s, avisos de 10 s).
const acelerar = () => { window.setTimeout = (f, ms, ...a) => real(f, ms >= 5000 ? 50 : ms, ...a); };
const porDefecto = { ...ajustes }, tareas = structuredClone(db[TAR]), eventos = structuredClone(events);

before(async () => {
  const doc = new DOMParser().parseFromString(await (await fetch('/index.html')).text(), 'text/html');
  doc.querySelectorAll('script').forEach(s => s.remove());
  document.body.append(...doc.body.childNodes);
  await import('../app.js');
  await espera(() => $('.semana') && $('.tarea') && $('.evento'));
});
beforeEach(async () => {
  falla.codigo = null;
  Object.assign(ajustes, porDefecto);
  db[TAR] = structuredClone(tareas);
  await agenda(...structuredClone(eventos));
  $('#n-tarea').value = '';
  $('#n-prioridad').value = 'Media';
  cerrar();
  escrituras.length = 0;
});
afterEach(async () => {
  window.setTimeout = real;
  ajustes.retener?.forEach(ok => ok());
  ajustes.retener = null;
  await guardado();
});

// ---------- Guardado de hábitos ----------
it('dos toques seguidos en un día sin fila crean una sola, y se puede desmarcar', async () => {
  boton('Gym').click();
  boton('Dormir 7h+').click();
  expect(boton('Gym').ariaPressed).to.equal('true');
  await guardado();
  boton('Gym').click();
  await guardado();
  expect(filas(0)).to.have.length(1);
  expect(filas(0)[0]).to.include({ Gym: '__NO__', 'Dormir 7h+': '__YES__' });
  expect([boton('Gym').ariaPressed, boton('Dormir 7h+').ariaPressed]).to.deep.equal(['false', 'true']);
});
it('con la url de la fila nueva no espera a la consulta, y una lectura atrasada no la borra', async () => {
  await sinFila(-4);
  Object.assign(ajustes, { conUrl: true, atrasada: structuredClone(db) });
  celda(-4, 'Gym').click();
  celda(-4, 'Dormir 7h+').click();
  await guardado();
  celda(-4, 'Gym').click();
  await guardado();
  await mcp.invalidate();
  expect(filas(-4)).to.have.length(1);
  expect(filas(-4)[0]).to.include({ Gym: '__NO__', 'Dormir 7h+': '__YES__' });
  expect([celda(-4, 'Gym').ariaPressed, celda(-4, 'Dormir 7h+').ariaPressed]).to.deep.equal(['false', 'true']);
});
it('sin url y con la consulta atrasada, nunca crea una segunda fila', async function () {
  this.timeout(10_000);
  await sinFila(-6);
  ajustes.atrasada = structuredClone(db);
  celda(-6, 'Gym').click();
  celda(-6, 'Dormir 7h+').click();
  await espera(() => aviso().includes('No se guardó «Dormir 7h+»'), 300);
  expect(filas(-6)).to.have.length(1);
  expect(celda(-6, 'Gym').ariaPressed).to.equal('true');
  ajustes.atrasada = null;
  celda(-6, 'Dormir 7h+').click();
  await guardado();
  expect(filas(-6)).to.have.length(1);
  expect(filas(-6)[0]['Dormir 7h+']).to.equal('__YES__');
});
it('antes de crear la fila de un día la busca; si no puede leer, no guarda y avisa', async () => {
  await sinFila(-3);
  db[HAB].push({ url: 'https://app.notion.com/p/de-notion', 'date:Fecha:start': d(-3) }); // aún no leída
  celda(-3, 'Gym').click();
  await guardado();
  expect(filas(-3)).to.have.length(1);
  expect(filas(-3)[0].Gym).to.equal('__YES__');
  await sinFila(-5);
  ajustes.lectura = 'needs_reauth';
  escrituras.length = 0;
  celda(-5, 'Gym').click();
  await espera(() => aviso().includes('No se guardó «Gym»'));
  expect(escrituras).to.have.length(0);
  expect(celda(-5, 'Gym').ariaPressed).to.equal('false');
});
it('mientras guarda dice «Guardando…», y ni un refresco ni toques rápidos cambian lo que se ve', async () => {
  ajustes.retener = [];
  const b = celda(-1, 'Práctica de algoritmos');
  b.click();
  ajustes.atrasada = { ...db, [HAB]: [] };
  await mcp.invalidate();
  expect(celda(-2, 'Dormir 7h+').ariaPressed).to.equal('true');
  expect(resumen()).to.include('Guardando…');
  ajustes.atrasada = null;
  b.click();
  b.click();
  const antes = [], mirar = new MutationObserver(l => antes.push(...l.map(m => m.oldValue)));
  mirar.observe(b, { attributeFilter: ['aria-pressed'], attributeOldValue: true });
  for (let i = 0; i < 3; i++) await soltar();
  await guardado();
  mirar.disconnect();
  expect(antes).to.not.include('false');
  expect(b.ariaPressed).to.equal('true');
});
it('tras guardar, la casilla es la misma y conserva el foco del teclado', async () => {
  const b = celda(-1, 'Gym');
  b.focus();
  b.click();
  await guardado();
  conFoco(b);
});
it('si Notion falla, la casilla vuelve y se avisa', async () => {
  falla.codigo = 'needs_reauth';
  boton('Leer +20min').click();
  await espera(() => aviso().includes('No se guardó'));
  await espera(() => boton('Leer +20min').ariaPressed === 'false');
  expect(escrituras).to.have.length(0);
});
it('si Notion guardó pero la respuesta falló, la casilla se corrige sola', async () => {
  acelerar();
  ajustes.respuestaPerdida = true;
  celda(-2, 'Práctica de algoritmos').click();
  await espera(() => aviso().includes('No se guardó'));
  await espera(() => celda(-2, 'Práctica de algoritmos').ariaPressed === 'true');
});
it('al tocar un hábito cambian «N de 7», su segmento de avance y el resumen', async () => {
  const cuenta = () => parseInt(boton('Sin gastos hormiga').closest('tr').querySelector('.cuenta').textContent);
  const segmento = () => $('#avance [data-area=Dinero]').classList.contains('lleno');
  const llenos = () => $$('#avance .lleno').length, enResumen = () => parseInt(resumen());
  const [n, l, r] = [cuenta(), llenos(), enResumen()];
  expect($$('#avance > *')).to.have.length($$('.semana tbody tr').length);
  expect(segmento()).to.equal(false);
  boton('Sin gastos hormiga').click();
  expect([cuenta(), segmento(), llenos(), enResumen()]).to.deep.equal([n + 1, true, l + 1, r + 1]);
  celda(-1, 'Sin gastos hormiga').click(); // otro día: cuenta, pero no llena el avance de hoy
  expect([cuenta(), llenos()]).to.deep.equal([n + 2, l + 1]);
  boton('Sin gastos hormiga').click();
  expect([cuenta(), segmento(), llenos()]).to.deep.equal([n + 1, false, l]);
});

// ---------- Tareas ----------
it('marca una tarea como hecha y la deshace', async () => {
  $('[data-k=ht1]').click();
  await espera(() => !$('[data-k=ht1]'));
  $('#aviso button').click();
  await espera(() => $('[data-k=ht1]'));
  expect(escrituras.map(e => e[1].properties.Estado)).to.deep.equal(['Hecha', 'Por hacer']);
});
it('«Pasar a mañana» y «Hecha» sin esperar: la tarea no reaparece', async () => {
  ajustes.retener = [];
  $('[data-k=mt1]').click();
  $('[data-k=ht1]').click();
  await espera(() => ajustes.retener.length === 2);
  const [mover, hecha] = ajustes.retener.splice(0);
  hecha(); // Notion responde en el orden contrario
  await espera(() => !$('[data-k=ht1]'));
  mover();
  await espera(() => escrituras.length === 2);
  await guardado();
  expect(hay('[data-k=ht1]')).to.equal(false);
});
it('agrega con su fecha y prioridad, sin crear tareas vacías, y la muestra aunque la consulta vaya atrasada', async () => {
  Object.assign(ajustes, { conUrl: true, atrasada: structuredClone(db) });
  agregar('   ');
  expect(aviso()).to.include('Escribe la tarea.');
  $('#n-prioridad').value = 'Alta';
  agregar('Prueba');
  await espera(() => $('#tareas').textContent.includes('Prueba'));
  expect(escrituras.map(e => e[1].pages[0].properties)).to.have.length(1);
  expect(escrituras[0][1].pages[0].properties).to.include({ Tarea: 'Prueba', Prioridad: 'Alta', 'date:Fecha:start': hoy });
});
it('al agregar no borra lo que se escribe mientras; si falla, pide revisar y devuelve el texto', async () => {
  ajustes.retener = [];
  agregar('Primera');
  $('#n-tarea').value = 'Segunda';
  await soltar();
  await enviado();
  expect($('#n-tarea').value).to.equal('Segunda');
  ajustes.retener = null;
  falla.codigo = 'upstream_error';
  agregar('Segunda');
  await espera(() => aviso().includes('No se pudo confirmar «Segunda»'));
  expect(aviso()).to.include('Revisa la lista');
  expect($('#n-tarea').value).to.equal('Segunda');
});
it('al completar, el foco pasa a la siguiente tarea, o al campo si no quedan; Deshacer lo devuelve', async () => {
  const completar = async () => {
    const n = hechas().length;
    hechas()[0].focus();
    hechas()[0].click();
    await espera(() => hechas().length === n - 1);
    await guardado();
  };
  const primera = hechas()[0].dataset.k;
  await completar();
  conFoco(hechas()[0]);
  $('#aviso button').focus();
  $('#aviso button').click();
  await espera(() => document.activeElement.dataset.k === primera);
  while (hechas().length) await completar();
  conFoco($('#n-tarea'));
});
it('si no se puede completar, el foco se queda y no se ofrece Deshacer', async () => {
  falla.codigo = 'upstream_error';
  const b = hechas()[1];
  b.focus();
  b.click();
  await espera(() => aviso().includes('No se guardó'));
  await espera(() => !b.disabled);
  conFoco(b);
  expect(aviso()).to.not.include('Deshacer');
});
it('trata los títulos como texto, no como HTML', () => {
  expect(hay('#tareas img')).to.equal(false);
  expect($('#tareas').textContent).to.include('<img src=x');
});

// ---------- Avisos y errores ----------
it('un error no caduca ni lo tapa un éxito; se quita al lograrlo o con «Cerrar»', async () => {
  acelerar();
  const tocar = () => celda(-2, 'Leer +20min').click();
  falla.codigo = 'upstream_error';
  tocar();
  await espera(() => aviso().includes('No se guardó «Leer +20min»'));
  falla.codigo = null;
  agregar('Uno');
  await enviado();
  await pausa(150);
  expect(aviso()).to.include('No se guardó').and.include('Tarea agregada');
  tocar();
  await espera(() => !aviso().includes('No se guardó'));
  await guardado();
  falla.codigo = 'upstream_error';
  tocar();
  await espera(() => aviso().includes('No se guardó'));
  cerrar();
  expect(aviso()).to.equal('');
});
it('los avisos simples se borran solos; «Deshacer» se queda', async () => {
  acelerar();
  agregar('  ');
  await espera(() => aviso() === '');
  $('[data-k=ht1]').click();
  await espera(() => aviso().includes('Deshacer'));
  await pausa(150);
  expect(aviso()).to.include('Deshacer');
});
it('un error pasajero conserva la lista; uno de sesión se explica en la sección y en el resumen', () => {
  const leida = vigias.find(([i]) => i.data?.view_url.includes('73b12fb8ed7f48dbad785abc941b09f3'))[1];
  leida({ type: 'error', error: { code: 'upstream_error', retryable: true } });
  expect(hay('[data-k=ht1]')).to.equal(true);
  leida({ type: 'error', error: { code: 'needs_reauth', retryable: false } });
  expect($('#tareas').textContent).to.include('caducó');
  expect(resumen()).to.include('caducó');
});
it('al cambiar de día con una tarea a medio escribir, avisa y no la borra', () => {
  $('#n-tarea').value = 'Borrador';
  const Fecha = window.Date;
  window.Date = class extends Fecha { constructor(...a) { super(...(a.length ? a : [Fecha.now() + 864e5])); } };
  try { document.dispatchEvent(new Event('visibilitychange')); } finally { window.Date = Fecha; }
  expect(aviso()).to.include('Ya es otro día');
  expect($('#n-tarea').value).to.equal('Borrador');
});

// ---------- «Sigue» y agenda ----------
const evento = (summary, a, b) => ({ summary, start: { dateTime: a }, end: { dateTime: b }, htmlLink: `https://www.google.com/calendar/${summary}` });
const enMinutos = m => new Date(Date.now() + m * 60_000).toISOString();

it('«Sigue» muestra el evento en curso o el siguiente, y dice cuando no hay ninguno con hora', async () => {
  const luego = evento('Luego', `${d(1)}T10:00:00`, `${d(1)}T11:00:00`);
  await agenda(luego);
  expect($('#sigue a').textContent).to.equal('Luego');
  expect($('#sigue time').textContent).to.equal(`${tituloDia(d(1))}, 10:00`);
  await agenda(luego, evento('Junta', enMinutos(-30), enMinutos(30)));
  expect($('#sigue a').textContent).to.equal('Junta');
  expect($('#sigue time').textContent).to.equal('Ahora mismo');
  await agenda({ summary: 'Feriado', start: { date: d(0) }, end: { date: d(1) } });
  expect($('#sigue').textContent).to.equal('Nada con hora en los próximos 7 días.');
});
it('si falla la agenda, «Sigue» no deja el evento viejo', async () => {
  await agenda(evento('Luego', `${d(1)}T10:00:00`, `${d(1)}T11:00:00`));
  const leida = vigias.find(([i]) => i.startTime)[1];
  leida({ type: 'error', error: { code: 'upstream_error', retryable: true } });
  expect($('#sigue a').textContent).to.equal('Luego');
  leida({ type: 'error', error: { code: 'needs_reauth', retryable: false } });
  expect($('#sigue').textContent).to.equal('Sin datos de la agenda.');
  expect(resumen()).to.include('La sesión de Google Calendar caducó.');
});
it('al refrescar, el foco sigue en el mismo día de un evento de varios días', async () => {
  const viaje = { summary: 'Viaje', start: { date: d(0) }, end: { date: d(3) }, htmlLink: 'https://www.google.com/calendar/viaje' };
  await agenda(viaje);
  $$('#agenda a')[2].focus();
  await agenda(viaje);
  conFoco($$('#agenda a')[2]);
});
