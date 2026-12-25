// Notion y Calendar de mentira, en memoria, con datos inventados.
import { fechaLocal, sumarDias, tituloDia } from '../logica.js';
const hoy = fechaLocal(new Date()), d = n => sumarDias(hoy, n), SI = '__YES__';
const pag = id => `https://app.notion.com/p/${id}`;
const fila = (n, m) => ({ url: pag('dia' + -n), 'Día': tituloDia(d(n)), 'date:Fecha:start': d(n), ...m });
export const db = {
  'f57ce88c-4b9a-4067-b32a-a992091cda36': [fila(-1, { Gym: SI, 'Leer +20min': SI }), fila(-2, { 'Dormir 7h+': SI }), fila(-3, { Gym: SI, 'Dormir 7h+': SI, 'Sin gastos hormiga': SI }), fila(-5, { 'Práctica de algoritmos': SI })],
  'aab7ae19-465c-4296-b6ce-5156cf22a806': [
    { url: pag('t1'), Tarea: 'Entregar el reporte de laboratorio', Estado: 'Por hacer', Prioridad: 'Alta', 'Área': 'Escuela', 'date:Fecha:start': d(-3) },
    { url: pag('t2'), Tarea: '<img src=x onerror=alert(1)> Comprar filamento', Estado: 'En curso', Prioridad: 'Baja', 'Área': 'Personal', 'date:Fecha:start': d(0) },
    { url: pag('t3'), Tarea: 'Actualizar el currículum en inglés', Estado: 'Por hacer', Prioridad: 'Media', 'Área': 'Carrera', 'date:Fecha:start': d(4) },
    { url: pag('t4'), Tarea: 'Revisar becas', Estado: 'Por hacer', Prioridad: 'Media', 'Área': 'Dinero' }],
  '433dab72-892b-815d-ab70-000b272c893c': [
    { url: pag('o1'), Objetivo: 'Leer 12 libros', Estado: 'En curso', Prioridad: 'Media', 'Próximo paso': 'Elegir el primero.', 'date:Plazo:start': d(-2) },
    { url: pag('o2'), Objetivo: 'Conseguir una pasantía', Estado: 'En curso', Prioridad: 'Principal', 'Próximo paso': 'Enviar tres solicitudes.', 'date:Plazo:start': d(200) }],
};
const events = [{ summary: 'Clase de redes', start: { dateTime: d(0) + 'T18:00:00' }, htmlLink: 'https://www.google.com/calendar/' }, { summary: 'Cumpleaños de Ana', start: { date: d(2) }, end: { date: d(3) } }];
export const escrituras = [];
export const falla = { codigo: null };
const leer = i => ({ payload: i.data ? { results: structuredClone(db[i.data.data_source_url.slice(13)].filter(x => x.Estado !== 'Hecha')) } : { events } });
const vigias = [];
export const mcp = {
  watchTool(s, t, i, h) { vigias.push([i, h]); queueMicrotask(() => h({ type: 'data', result: leer(i) })); return () => {}; },
  async invalidate() { for (const [i, h] of vigias) h({ type: 'data', result: leer(i) }); },
  async callTool(s, t, i) {
    await new Promise(ok => setTimeout(ok, 20));
    if (t.includes('query')) return leer(i);
    if (falla.codigo) throw { code: falla.codigo, retryable: false };
    escrituras.push([t, structuredClone(i)]);
    if (t.includes('create')) db[i.parent.data_source_id].push({ url: pag('n' + escrituras.length), ...i.pages[0].properties });
    else Object.assign(Object.values(db).flat().find(x => x.url.endsWith('/' + i.page_id)), i.properties);
    return { payload: {} };
  },
};
window.claude = { use: async () => mcp };
