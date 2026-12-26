import { expect } from '@esm-bundle/chai';

const espera = async f => { for (let i = 0; i < 100; i++) { const r = f(); if (r) return r; await new Promise(ok => setTimeout(ok, 20)); } throw Error('no ocurrió: ' + f); };
const dia = n => { const d = new Date(); d.setDate(d.getDate() + n); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };

// Almacén de mentira: avisa al instante, mezcla objetos en update y puede fallar.
function almacen(inicial = {}) {
  const docs = new Map(Object.entries(inicial)), a = { docs, falla: false };
  let oyente;
  const emitir = () => oyente?.({ empty: !docs.size, metadata: { fromCache: false }, docs: [...docs].map(([id, d]) => ({ id, data: () => structuredClone(d) })) });
  const op = f => async (...x) => { if (a.falla) throw { code: 'unavailable' }; f(...x); emitir(); };
  a.db = { collection: () => ({
    onSnapshot(f) { oyente = f; setTimeout(emitir); },
    doc: id => ({ set: op(d => docs.set(id, d)), delete: op(() => docs.delete(id)),
      update: op(d => { const v = docs.get(id); docs.set(id, { ...v, ...d, ...(d.dias && { dias: { ...v.dias, ...d.dias } }) }); }) }),
  }) };
  return a;
}
let marco;
async function abrir(a) {
  const html = await (await fetch('/tablero/index.html')).text();
  marco = document.createElement('iframe');
  marco.style.cssText = 'width:1000px;height:800px';
  window.claudeFalso = a && { use: async () => a.db };
  marco.srcdoc = html.replace('<head>', '<head><base href="/tablero/"><script>window.claude = parent.claudeFalso</script>');
  document.body.append(marco);
  await espera(() => marco.contentDocument?.querySelector('#anillo')?.pintado !== undefined);
  return s => marco.contentDocument.querySelector(s);
}
afterEach(() => marco.remove());

it('sin datos muestra ejemplos y no guarda nada hasta «Empezar con los míos»', async () => {
  const a = almacen(), $ = await abrir(a);
  $('.habito').click();
  $('.check').click();
  expect(a.docs.size).to.equal(0);
  $('[data-a=empezar]').click();
  await espera(() => a.docs.has('inicio'));
  expect($('.habito')).to.equal(null);
  expect($('#tareas').textContent).to.include('No hay nada');
});
it('agrega un pendiente, lo marca y el anillo avanza', async () => {
  const a = almacen({ inicio: { tipo: 'inicio' } }), $ = await abrir(a);
  $('[data-k="+tarea"]').click();
  $('#f-nombre').value = '<img src=x> Prueba';
  $('#f .fuerte').click();
  await espera(() => $('.check'));
  expect($('#tareas img')).to.equal(null);
  $('.check').click();
  await espera(() => $('#anillo b').textContent === '1 de 1');
  expect([...a.docs.values()][1]).to.include({ fecha: dia(0), hecha: dia(0) });
});
it('marcar hoy conserva los demás días del hábito', async () => {
  const a = almacen({ h: { tipo: 'habito', nombre: 'Leer', area: 'Personal', dias: { [dia(-1)]: true } } }), $ = await abrir(a);
  $('.habito').click();
  await espera(() => $('.habito').ariaPressed === 'true');
  expect(a.docs.get('h').dias).to.deep.equal({ [dia(-1)]: true, [dia(0)]: true });
  expect($('.habito').textContent).to.include('2 días seguidos');
});
it('un pendiente atrasado sale hoy, pasa a mañana y se deshace', async () => {
  const a = almacen({ t: { tipo: 'tarea', nombre: 'Reporte', area: 'Escuela', fecha: dia(-3), hora: '', hecha: '' } }), $ = await abrir(a);
  expect($('.tarde')).to.not.equal(null);
  $('.corto').click();
  await espera(() => a.docs.get('t').fecha === dia(1) && $('#aviso button'));
  expect($('.check')).to.equal(null);
  $('#aviso button').click();
  await espera(() => a.docs.get('t').fecha === dia(-3));
});
it('borrar se puede deshacer', async () => {
  const meta = { tipo: 'meta', nombre: 'Ahorrar', area: 'Dinero', avance: 40 }, a = almacen({ inicio: { tipo: 'inicio' }, m: meta }), $ = await abrir(a);
  $('.meta').click();
  $('#f-borrar').click();
  await espera(() => !a.docs.has('m') && $('#aviso button'));
  $('#aviso button').click();
  await espera(() => a.docs.has('m'));
  expect(a.docs.get('m')).to.deep.equal(meta);
});
it('si no se pudo guardar, lo dice', async () => {
  const a = almacen({ h: { tipo: 'habito', nombre: 'Leer', area: 'Personal', dias: {} } }), $ = await abrir(a);
  a.falla = true;
  $('.habito').click();
  await espera(() => $('#aviso').textContent.includes('No se guardó'));
  expect($('.habito').ariaPressed).to.equal('false');
});
it('el menú muestra una sección a la vez', async () => {
  const $ = await abrir(null), visibles = () => [...marco.contentDocument.querySelectorAll('main [data-vista]')].filter(n => !n.hidden).map(n => n.dataset.vista);
  expect(visibles()).to.deep.equal(['inicio']);
  marco.contentWindow.location.hash = 'habitos';
  await espera(() => visibles()[0] === 'habitos');
  expect(visibles()).to.have.length(1);
  expect($('nav [aria-current]').textContent).to.include('Hábitos');
});
