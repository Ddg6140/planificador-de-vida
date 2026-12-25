import { expect } from '@esm-bundle/chai';
import { fechaLocal, sumarDias, tituloDia, idDePagina, diasDe, marcado, cambiosHabito, agruparTareas, agruparEventos, mudanza } from '../logica.js';

const fila = (id, fecha, marcas = {}) => ({ url: `https://app.notion.com/p/${id}`, 'date:Fecha:start': fecha, ...marcas });

describe('fechas', () => {
  it('usa el día local aunque en UTC ya sea mañana', () => {
    expect(fechaLocal(new Date(2026, 11, 25, 23, 50))).to.equal('2026-12-25');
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
});

describe('mover una tarea', () => {
  it('conserva la hora y se puede deshacer', () => {
    const t = { 'date:Fecha:start': '2026-12-20T09:00:00', 'date:Fecha:is_datetime': 1 };
    const [ida, vuelta] = mudanza(t, '2026-12-26');
    expect(ida['date:Fecha:start']).to.equal('2026-12-26T09:00:00');
    expect({ ...t, ...ida, ...vuelta }).to.deep.equal(t);
  });
  it('sin fecha previa, deshacer la quita', () => {
    expect(mudanza({}, '2026-12-26')[1]).to.deep.equal({ 'date:Fecha:start': null });
  });
});
