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
export const events = [{ summary: 'Clase de redes', start: { dateTime: d(0) + 'T18:00:00' }, htmlLink: 'https://www.google.com/calendar/' }, { summary: 'Cumpleaños de Ana', start: { date: d(2) }, end: { date: d(3) } }];
export const escrituras = [];
export const falla = { codigo: null };
// Solo para las pruebas: con estos valores, demo.html funciona como siempre.
export const ajustes = {
  conUrl: false, // crear devuelve la url de la página nueva
  retener: null, // lista: cada escritura espera a que se llame a su función
  atrasada: null, // copia vieja de db: lo que responden las consultas
  lectura: null, // código de error de las consultas hechas con callTool
  respuestaPerdida: false, // se guarda, pero la llamada falla
};
let creadas = 0;
const VISTAS = { '9f209de3d3a7436ba92da3f6b64c151c': 'f57ce88c-4b9a-4067-b32a-a992091cda36', '73b12fb8ed7f48dbad785abc941b09f3': 'aab7ae19-465c-4296-b6ce-5156cf22a806', '433dab72892b813fae45d19053093209': '433dab72-892b-815d-ab70-000b272c893c' };
const leer = i => ({ payload: i.data ? { results: structuredClone((ajustes.atrasada ?? db)[VISTAS[new URL(i.data.view_url).pathname.split('/').pop()]]), has_more: false } : { events } });
export const vigias = [];
export const mcp = {
  watchTool(s, t, i, h) { vigias.push([i, h]); queueMicrotask(() => h({ type: 'data', result: leer(i) })); return () => {}; },
  async invalidate() { for (const [i, h] of vigias) h({ type: 'data', result: leer(i) }); },
  async callTool(s, t, i) {
    const consulta = t.includes('query');
    await new Promise(ok => ajustes.retener && !consulta ? ajustes.retener.push(ok) : setTimeout(ok, 20));
    if (consulta && ajustes.lectura) throw { code: ajustes.lectura, retryable: false };
    if (consulta) return leer(i);
    if (falla.codigo) throw { code: falla.codigo, retryable: false };
    escrituras.push([t, structuredClone(i)]);
    let url;
    if (t.includes('create')) db[i.parent.data_source_id].push({ url: url = pag('n' + ++creadas), ...i.pages[0].properties });
    else Object.assign(Object.values(db).flat().find(x => x.url.endsWith('/' + i.page_id)), i.properties);
    if (ajustes.respuestaPerdida) throw { code: 'upstream_error', retryable: true };
    return { payload: url && ajustes.conUrl ? { pages: [{ url }] } : {} };
  },
};
window.claude = { use: async () => mcp };
