import { expect } from '@esm-bundle/chai';
import { db, escrituras, falla } from './falso.js';
import { fechaLocal } from '../logica.js';

const $ = s => document.querySelector(s);
const espera = async f => { for (let i = 0; i < 100; i++) { if (f()) return; await new Promise(r => setTimeout(r, 20)); } throw Error('no ocurrió: ' + f); };
const hoy = fechaLocal(new Date());
const boton = h => $(`[data-k="${hoy}|${h}"]`);
const HAB = 'f57ce88c-4b9a-4067-b32a-a992091cda36';
const filasHoy = () => db[HAB].filter(f => f['date:Fecha:start'] === hoy);

before(async () => {
  const doc = new DOMParser().parseFromString(await (await fetch('/index.html')).text(), 'text/html');
  doc.querySelectorAll('script').forEach(s => s.remove());
  document.body.append(...doc.body.childNodes);
  await import('../app.js');
  await espera(() => $('.semana') && $('.tarea') && $('.evento'));
});
beforeEach(() => { falla.codigo = null; escrituras.length = 0; });

it('dos toques seguidos en un día sin fila crean una sola', async () => {
  boton('Gym').click();
  boton('Dormir 7h+').click();
  expect(boton('Gym').ariaPressed).to.equal('true');
  await espera(() => escrituras.length === 2);
  await espera(() => filasHoy()[0]?.['Dormir 7h+'] === '__YES__');
  expect(filasHoy()).to.have.length(1);
  expect(filasHoy()[0].Gym).to.equal('__YES__');
});
it('conserva el foco del teclado al redibujar', async () => {
  boton('Gym').focus();
  boton('Gym').click();
  await espera(() => filasHoy()[0].Gym === '__NO__');
  expect(document.activeElement).to.equal(boton('Gym'));
});
it('si Notion falla, la casilla vuelve y se avisa', async () => {
  falla.codigo = 'needs_reauth';
  boton('Leer +20min').click();
  await espera(() => $('#aviso').textContent.includes('No se guardó'));
  await espera(() => boton('Leer +20min').ariaPressed === 'false');
  expect(escrituras).to.have.length(0);
});
it('marca una tarea como hecha y la deshace', async () => {
  $('[data-k=ht1]').click();
  await espera(() => !$('[data-k=ht1]'));
  $('#aviso button').click();
  await espera(() => $('[data-k=ht1]'));
  expect(escrituras.map(e => e[1].properties.Estado)).to.deep.equal(['Hecha', 'Por hacer']);
});
it('agrega una tarea', async () => {
  $('#n-tarea').value = 'Prueba';
  $('#nueva button').click();
  await espera(() => $('#tareas').textContent.includes('Prueba'));
  expect(escrituras[0][1].pages[0].properties['date:Fecha:start']).to.equal(hoy);
});
it('trata los títulos como texto, no como HTML', () => {
  expect($('#tareas img')).to.equal(null);
  expect($('#tareas').textContent).to.include('<img src=x');
});
