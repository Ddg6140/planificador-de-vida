// Lógica pura: sin red ni DOM, para poder probarla sola.
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const PESO = { Alta: 0, Media: 1, Baja: 2 };
const FECHA = 'date:Fecha:start', FIN = 'date:Fecha:end';

export const aFecha = iso => new Date(iso + 'T12:00:00'); // mediodía: inmune a cambios de horario
export const fechaLocal = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
export const diaDe = iso => iso?.length > 10 ? fechaLocal(new Date(iso)) : iso ?? ''; // con hora puede venir en UTC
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
  const dia = t => diaDe(t[FECHA]);
  const orden = (a, b) => dia(a).localeCompare(dia(b)) || (PESO[a.Prioridad] ?? 3) - (PESO[b.Prioridad] ?? 3);
  for (const t of tareas.toSorted(orden)) {
    const d = dia(t);
    g[!d ? 'sinFecha' : (diaDe(t[FIN]) || d) < hoy ? 'atrasadas' : d <= hoy ? 'hoy' : 'proximas'].push(t);
  }
  return g;
}

// Repite cada evento en todos sus días visibles (hoy a hoy+6).
export function agruparEventos(eventos, hoy) {
  const inicio = e => new Date(e.start.dateTime ?? e.start.date);
  const orden = (a, b) => !!b.start.date - !!a.start.date || inicio(a) - inicio(b);
  const primero = e => e.start.date ?? diaDe(e.start.dateTime);
  // El fin es exclusivo: acabar a medianoche no ocupa el día siguiente.
  const ultimo = e => e.end?.date ? sumarDias(e.end.date, -1) : e.end?.dateTime ? fechaLocal(new Date(new Date(e.end.dateTime) - 1)) : '';
  const ordenados = eventos.toSorted(orden);
  return Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i)).map(dia => ({
    dia,
    eventos: ordenados.filter(e => primero(e) === dia || (primero(e) < dia && dia <= ultimo(e)))
      .map(e => primero(e) < dia ? { ...e, continua: true } : e),
  })).filter(g => g.eventos.length);
}

// Lo que está en curso o viene después; los de todo el día no compiten con los que tienen hora.
export const siguienteEvento = (eventos, ahora) => eventos
  .filter(e => e.start.dateTime && new Date(e.end?.dateTime ?? e.start.dateTime) > ahora)
  .toSorted((a, b) => new Date(a.start.dateTime) - new Date(b.start.dateTime))[0];

// Pasa una fecha a otro día sin cambiar su hora local.
function ponerDia(iso, dia) {
  if (!/(Z|[+-]\d\d:?\d\d)$/.test(iso)) return dia + iso.slice(10);
  const d = new Date(iso), [a, m, n] = dia.split('-');
  d.setFullYear(a, m - 1, n);
  return d.toISOString();
}

// Cambio para mover la tarea de día y el que lo deshace. Conserva la hora y la duración si las tenía.
export function mudanza(t, dia) {
  const inicio = t[FECHA], fin = t[FIN];
  const conHora = t['date:Fecha:is_datetime'] ?? 0;
  const poner = (iso, d) => conHora ? ponerDia(iso, d) : d;
  const ida = { [FECHA]: inicio ? poner(inicio, dia) : dia, 'date:Fecha:is_datetime': conHora };
  if (!inicio) return [ida, { [FECHA]: null }];
  const vuelta = { [FECHA]: inicio, 'date:Fecha:is_datetime': conHora };
  if (!fin) return [ida, vuelta];
  const corridos = Math.round((aFecha(dia) - aFecha(diaDe(inicio))) / 864e5);
  return [{ ...ida, [FIN]: poner(fin, sumarDias(diaDe(fin), corridos)) }, { ...vuelta, [FIN]: fin }];
}
