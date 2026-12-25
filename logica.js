// Lógica pura: sin red ni DOM, para poder probarla sola.
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const PESO = { Alta: 0, Media: 1, Baja: 2 };
const FECHA = 'date:Fecha:start';

export const aFecha = iso => new Date(iso + 'T12:00:00'); // mediodía: inmune a cambios de horario
export const fechaLocal = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
export function sumarDias(iso, n) {
  const d = aFecha(iso);
  d.setDate(d.getDate() + n);
  return fechaLocal(d);
}
export function tituloDia(iso) {
  const d = aFecha(iso);
  return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`;
}
export const idDePagina = url => new URL(url).pathname.split('/').pop();

export const diasDe = filas => Map.groupBy(filas.filter(f => f[FECHA]), f => f[FECHA].slice(0, 10));
export const marcado = (dias, dia, habito) => (dias.get(dia) ?? []).some(f => f[habito] === '__YES__');

// Notion crea la fila del día por la mañana; si la página se adelantó, ese día queda con dos filas.
export function cambiosHabito(dias, dia, habito, valor) {
  const filas = dias.get(dia) ?? [];
  if (marcado(dias, dia, habito) === valor) return [];
  const props = { [habito]: valor ? '__YES__' : '__NO__' };
  if (!filas.length) return [{ crear: { 'Día': tituloDia(dia), [FECHA]: dia, 'date:Fecha:is_datetime': 0, ...props } }];
  const tocar = valor ? filas.slice(0, 1) : filas.filter(f => f[habito] === '__YES__');
  return tocar.map(f => ({ id: idDePagina(f.url), props }));
}

export function agruparTareas(tareas, hoy) {
  const g = { atrasadas: [], hoy: [], proximas: [], sinFecha: [] };
  const dia = t => t[FECHA]?.slice(0, 10) ?? '';
  const orden = (a, b) => dia(a).localeCompare(dia(b)) || (PESO[a.Prioridad] ?? 3) - (PESO[b.Prioridad] ?? 3);
  for (const t of tareas.toSorted(orden)) {
    const d = dia(t);
    g[!d ? 'sinFecha' : d < hoy ? 'atrasadas' : d === hoy ? 'hoy' : 'proximas'].push(t);
  }
  return g;
}

export function agruparEventos(eventos, hoy) {
  const inicio = e => e.start.dateTime ?? e.start.date;
  const dia = e => {
    const d = e.start.date ?? fechaLocal(new Date(e.start.dateTime));
    return d < hoy ? hoy : d;
  };
  const porDia = Map.groupBy(eventos.toSorted((a, b) => inicio(a).localeCompare(inicio(b))), dia);
  return [...porDia].map(([d, l]) => ({ dia: d, eventos: l })).sort((a, b) => a.dia.localeCompare(b.dia));
}

// Cambio para mover la tarea de día y el que lo deshace. Conserva la hora si la tenía.
export function mudanza(t, dia) {
  const inicio = t[FECHA], fin = t['date:Fecha:end'];
  const conHora = t['date:Fecha:is_datetime'] ?? 0;
  const ida = { [FECHA]: conHora ? dia + inicio.slice(10) : dia, 'date:Fecha:is_datetime': conHora };
  if (!inicio) return [ida, { [FECHA]: null }];
  const vuelta = { [FECHA]: inicio, 'date:Fecha:is_datetime': conHora };
  return fin ? [{ ...ida, 'date:Fecha:end': null }, { ...vuelta, 'date:Fecha:end': fin }] : [ida, vuelta];
}
