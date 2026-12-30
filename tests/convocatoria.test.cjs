const { test } = require('node:test')
const assert = require('node:assert/strict')
require('ts-node/register/transpile-only')
const { evaluarConvocatoria } = require('../src/modules/cohortes/disponibilidad')
const base = {
  estado: 'ACTIVA', formularioId: 1, inscripcionPausada: false,
  fechaInicioInscripcion: new Date('2026-05-01'), fechaFinInscripcion: new Date('2026-05-02'),
  cupos: 1, cuposListaEspera: 1, inscriptos: [],
}
function check(changes, estado, abierta, time = '2026-05-01T03:00:00Z') {
  const result = evaluarConvocatoria({ ...base, ...changes }, new Date(time))
  assert.equal(result.estadoInscripcion, estado)
  assert.equal(result.inscripcionHabilitada, abierta)
}
test('fechas inclusivas de Buenos Aires y límites opcionales', () => {
  check({}, 'Próximamente', false, '2026-05-01T02:59:59Z')
  check({}, 'Abierta', true)
  check({}, 'Abierta', true, '2026-05-03T02:59:59Z')
  check({}, 'Cerrada', false, '2026-05-03T03:00:00Z')
  check({fechaInicioInscripcion:null, fechaFinInscripcion:null}, 'Abierta', true)
})
test('control manual, estado, formulario y cupos', () => {
  check({inscripcionPausada:true}, 'Pausada', false)
  for (const estado of ['INACTIVA', 'FINALIZADA', 'CANCELADA']) check({estado}, 'Cerrada', false)
  check({formularioId:null}, 'Sin formulario', false)
  const regular = {estado:'PENDIENTE'}
  check({inscriptos:[regular]}, 'Lista de espera', true)
  check({inscriptos:[regular, {estado:'LISTA_ESPERA'}]}, 'Cupos agotados', false)
})
