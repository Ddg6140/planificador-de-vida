import { expect } from '@esm-bundle/chai';
import { diaDe, fechaLocal, sumarDias, tituloDia, idDePagina, diasDe, marcado, cambiosHabito, agruparTareas, agruparEventos, mudanza, siguienteEvento } from '../logica.js';

const utc = (dia, h, min = 0) => new Date(2026, 11, dia, h, min).toISOString(); // hora local de diciembre, escrita en UTC
const fila = (id, fecha, marcas = {}) => ({ url: `https://app.notion.com/p/${id}`, 'date:Fecha:start': fecha, ...marcas });

describe('fechas', () => {
  it('usa el día local aunque en UTC ya sea mañana', () => {
    expect(fechaLocal(new Date(2026, 11, 25, 23, 50))).to.equal('2026-12-25');
  });
  it('diaDe da el día local con o sin hora, y vacío si no hay fecha', () => {
    expect(['2026-12-25', '2026-12-25T23:50:00', utc(25, 0, 30), utc(25, 23, 30)].map(diaDe)).to.deep.equal(Array(4).fill('2026-12-25'));
    expect([undefined, null].map(diaDe)).to.deep.equal(['', '']);
  });
  it('cruza el fin de año', () => {
    expect(sumarDias('2026-12-31', 1)).to.equal('2027-01-01');
  });
  it('titula el día igual que las filas que ya existen en Notion', () => {
    expect(tituloDia('2026-12-24')).to.equal('Jue 24 dic');
    expect(tituloDia('2026-12-23')).to.equal('Mié 23 dic');
  });
});

describe('hábitos', () => {
  it('crea la fila del día cuando falta', () => {
    expect(cambiosHabito(diasDe([]), '2026-12-25', 'Gym', true)).to.deep.equal([{
      crear: { 'Día': 'Vie 25 dic', 'date:Fecha:start': '2026-12-25', 'date:Fecha:is_datetime': 0, Gym: '__YES__' },
    }]);
  });
  it('actualiza la fila existente sin crear otra', () => {
    const dias = diasDe([fila('a1', '2026-12-25', { Gym: '__NO__' })]);
    expect(cambiosHabito(dias, '2026-12-25', 'Gym', true)).to.deep.equal([{ id: 'a1', props: { Gym: '__YES__' } }]);
  });
  it('si el día está duplicado, cuenta como hecho en cualquiera y se desmarca en todas', () => {
    const dias = diasDe([fila('a1', '2026-12-25', { Gym: '__NO__' }), fila('b2', '2026-12-25', { Gym: '__YES__' })]);
    expect(marcado(dias, '2026-12-25', 'Gym')).to.equal(true);
    expect(cambiosHabito(dias, '2026-12-25', 'Gym', false)).to.deep.equal([{ id: 'b2', props: { Gym: '__NO__' } }]);
  });
  it('no escribe nada si el valor ya es el pedido', () => {
    const dias = diasDe([fila('a1', '2026-12-25', { Gym: '__YES__' })]);
    expect(cambiosHabito(dias, '2026-12-25', 'Gym', true)).to.deep.equal([]);
  });
  it('lee el id de la página ignorando los parámetros', () => {
    expect(idDePagina('https://app.notion.com/p/abc123?pvs=204')).to.equal('abc123');
  });
});

describe('tareas', () => {
  const t = (Tarea, fecha, Prioridad) => ({ Tarea, Prioridad, ...(fecha && { 'date:Fecha:start': fecha }) });
  it('separa atrasadas, hoy, próximas y sin fecha', () => {
    const g = agruparTareas([t('a', '2026-12-24'), t('b', '2026-12-25'), t('c', '2026-12-26'), t('d')], '2026-12-25');
    expect([g.atrasadas, g.hoy, g.proximas, g.sinFecha].map(l => l.map(x => x.Tarea).join())).to.deep.equal(['a', 'b', 'c', 'd']);
  });
  it('ordena por fecha y, el mismo día, por prioridad', () => {
    const g = agruparTareas([t('baja', '2026-12-20', 'Baja'), t('alta', '2026-12-20', 'Alta'), t('antes', '2026-12-12', 'Baja')], '2026-12-25');
    expect(g.atrasadas.map(x => x.Tarea)).to.deep.equal(['antes', 'alta', 'baja']);
  });
  it('una tarea de hoy con hora cuenta como de hoy', () => expect(agruparTareas([{ 'date:Fecha:start': '2026-12-25T09:00:00' }], '2026-12-25').hoy).to.have.length(1));
  it('con la hora en UTC, cuenta el día local', () => {
    expect(agruparTareas([t('madrugada', utc(25, 0, 30)), t('noche', utc(25, 23, 30))], '2026-12-25').hoy).to.have.length(2);
  });
  it('una tarea de varios días es de hoy mientras sigue en curso', () => {
    const varios = fin => ({ ...t(fin, '2026-12-22'), 'date:Fecha:end': fin });
    const g = agruparTareas(['2026-12-24', '2026-12-25', '2026-12-30'].map(varios), '2026-12-25');
    expect([g.atrasadas, g.hoy].map(l => l.map(x => x.Tarea))).to.deep.equal([['2026-12-24'], ['2026-12-25', '2026-12-30']]);
  });
});

describe('agenda', () => {
  it('agrupa por día y pone primero los eventos de todo el día', () => {
    const e = agruparEventos([
      { summary: 'x', start: { dateTime: '2026-12-26T09:00:00' } },
      { summary: 'feriado', start: { date: '2026-12-26' }, end: { date: '2026-12-27' } },
    ], '2026-12-25');
    expect(e).to.have.length(1);
    expect(e[0].dia).to.equal('2026-12-26');
    expect(e[0].eventos.map(x => x.summary)).to.deep.equal(['feriado', 'x']);
  });
  it('muestra hoy un evento que empezó ayer y sigue', () => {
    expect(agruparEventos([{ summary: 'viaje', start: { date: '2026-12-24' }, end: { date: '2026-12-28' } }], '2026-12-25')[0].dia).to.equal('2026-12-25');
  });
  it('el día de un evento es el de la hora local', () => {
    const e = agruparEventos([{ start: { dateTime: utc(25, 0, 30) } }, { start: { dateTime: utc(25, 23, 30) } }], '2026-12-25');
    expect(e.map(g => [g.dia, g.eventos.length])).to.deep.equal([['2026-12-25', 2]]);
  });
  const dias = (start, end) => agruparEventos([{ start, end }], '2026-12-25').map(g => [g.dia, g.eventos[0].continua ?? false]);
  it('repite un evento de varios días, con fin exclusivo, y marca los que continúan', () => {
    expect(dias({ date: '2026-12-27' }, { date: '2026-12-30' })).to.deep.equal([['2026-12-27', false], ['2026-12-28', true], ['2026-12-29', true]]);
  });
  it('recorta el evento largo al rango visible, de hoy a hoy+6', () => {
    const d = dias({ date: '2026-12-01' }, { date: '2027-02-01' });
    expect([d.length, d[0], d.at(-1)]).to.deep.equal([7, ['2026-12-25', true], ['2026-12-31', true]]);
  });
  it('el que empezó anoche continúa hoy; el que acaba a medianoche no pasa al día siguiente', () => {
    expect(dias({ dateTime: utc(24, 22) }, { dateTime: utc(25, 2) })).to.deep.equal([['2026-12-25', true]]);
    expect(dias({ dateTime: utc(25, 22) }, { dateTime: utc(26, 0) })).to.deep.equal([['2026-12-25', false]]);
    expect(dias({ dateTime: utc(25, 0) }, { dateTime: utc(25, 0) })).to.deep.equal([['2026-12-25', false]]);
  });
  it('no modifica los eventos recibidos', () => {
    const e = { start: { date: '2026-12-24' }, end: { date: '2026-12-28' } }, antes = structuredClone(e);
    agruparEventos([e], '2026-12-25');
    expect(e).to.deep.equal(antes);
  });
  it('ordena por el instante aunque se mezclen zonas, con los de todo el día primero', () => {
    const e = agruparEventos([
      { summary: 'nueve', start: { dateTime: '2026-12-26T09:00:00-06:00' } },
      { summary: 'ocho', start: { dateTime: '2026-12-26T14:00:00Z' } },
    ], '2026-12-25');
    expect(e.flatMap(g => g.eventos.map(x => x.summary))).to.deep.equal(['ocho', 'nueve']);
    const hoy = agruparEventos([
      { summary: 'anoche', start: { dateTime: utc(24, 22) }, end: { dateTime: utc(25, 2) } },
      { summary: 'feriado', start: { date: '2026-12-25' }, end: { date: '2026-12-26' } },
    ], '2026-12-25')[0].eventos;
    expect(hoy.map(x => x.summary)).to.deep.equal(['feriado', 'anoche']);
  });
});

describe('mover una tarea', () => {
  it('conserva la hora y se puede deshacer', () => {
    const t = { 'date:Fecha:start': '2026-12-20T09:00:00', 'date:Fecha:is_datetime': 1 };
    const [ida, vuelta] = mudanza(t, '2026-12-26');
    expect(ida['date:Fecha:start']).to.equal('2026-12-26T09:00:00');
    expect({ ...t, ...ida, ...vuelta }).to.deep.equal(t);
  });
  const mover = (inicio, fin, conHora) => {
    const t = { 'date:Fecha:start': inicio, 'date:Fecha:end': fin, 'date:Fecha:is_datetime': conHora };
    const [ida, vuelta] = mudanza(t, '2026-12-26');
    expect({ ...t, ...ida, ...vuelta }).to.deep.equal(t);
    return [ida['date:Fecha:start'], ida['date:Fecha:end']];
  };
  it('conserva la duración', () => {
    expect(mover('2026-12-24', '2026-12-30', 0)).to.deep.equal(['2026-12-26', '2027-01-01']);
    expect(mover('2026-12-24T09:00:00', '2026-12-24T10:00:00', 1)).to.deep.equal(['2026-12-26T09:00:00', '2026-12-26T10:00:00']);
  });
  it('con la hora en UTC, mueve el día local y conserva la hora local', () => {
    expect(mover(utc(25, 20), utc(26, 1), 1)).to.deep.equal([utc(26, 20), utc(27, 1)]);
    expect(mover(utc(25, 0, 30), utc(25, 2), 1)).to.deep.equal([utc(26, 0, 30), utc(26, 2)]);
  });
  it('sin fecha previa, deshacer la quita', () => {
    expect(mudanza({}, '2026-12-26')[1]).to.deep.equal({ 'date:Fecha:start': null });
  });
});

it('siguienteEvento: en curso antes que futuro; ignora pasados y de todo el día', () => {
  const ev = (summary, a, b) => ({ summary, start: { dateTime: `2026-03-10T${a}:00` }, ...(b && { end: { dateTime: `2026-03-10T${b}:00` } }) });
  const l = [ev('tarde', '18:00', '19:00'), ev('pasado', '08:00', '09:00'), ev('en curso', '11:00', '13:00'), { summary: 'día', start: { date: '2026-03-10' } }];
  const a = h => siguienteEvento(l, new Date(`2026-03-10T${h}:00`))?.summary;
  expect([a('10:00'), a('12:00'), a('13:00'), a('19:00')]).to.deep.equal(['en curso', 'en curso', 'tarde', undefined]);
});
