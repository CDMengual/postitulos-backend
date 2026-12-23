const { test } = require('node:test')
const assert = require('node:assert/strict')
require('ts-node/register/transpile-only')
const { cursanteService } = require('../src/modules/cursantes/cursante.service')
const { cursanteRepository } = require('../src/modules/cursantes/cursante.repository')
const { inscripcionService } = require('../src/modules/inscripciones')

test('Alta de cursante con distrito opcional y región derivada', async t => {
  const persona = { nombre: 'Ana', apellido: 'Demo', dni: '12345678' }
  const altas = []
  t.mock.method(cursanteRepository, 'findByDni', async () => null)
  t.mock.method(cursanteRepository, 'findDistrito', async id => id === 7 ? { id, regionId: 2 } : null)
  t.mock.method(cursanteRepository, 'create', async data => {
    altas.push(data)
    return { ...persona, id: 1 }
  })
  t.mock.method(cursanteRepository, 'findById', async () => persona)
  t.mock.method(inscripcionService, 'inscribirCursante', async () => ({}))
  await cursanteService.createStandalone(persona)
  await cursanteService.createStandalone({ ...persona, distritoId: null })
  assert.equal(altas[0].distrito, undefined)
  assert.equal(altas[1].region, undefined)
  await cursanteService.createStandalone({ ...persona, distritoId: 7 })
  await cursanteService.createOrAssignToAula({ ...persona, distritoId: 7, aulaId: 3 })
  for (const alta of altas.slice(2)) {
    assert.equal(alta.distrito.connect.id, 7)
    assert.equal(alta.region.connect.id, 2)
  }
  for (const distritoId of [0, -1, true, 3.5, 999]) {
    await assert.rejects(cursanteService.createStandalone({ ...persona, distritoId }), /distrito/i)
  }
  assert.equal(altas.length, 4)
})
