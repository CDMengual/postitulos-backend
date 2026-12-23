// Ejecutar únicamente con una base PostgreSQL local descartable y migrada.
const assert = require('node:assert/strict')
const { test } = require('node:test')
const url = new URL(process.env.TEST_DATABASE_URL)
assert.equal(url.hostname, '127.0.0.1')
assert.equal(url.searchParams.get('schema'), 'prueba_cupos')
process.env.DATABASE_URL = process.env.DIRECT_URL = url.href
require('ts-node/register/transpile-only')
const db = require('../src/prisma/client').default
const { publicService } = require('../src/modules/public/public.service')

test('PostgreSQL serializa el último cupo y distingue espera, rechazo y duplicados', async t => {
  t.after(() => db.$disconnect())
  const postitulo = await db.postitulo.upsert({
    where: { codigo: 'EI' }, create: { codigo: 'EI', nombre: 'Prueba' }, update: {},
  })
  const formulario = await db.formulario.create({ data: {
    nombre: 'Prueba', postituloId: postitulo.id,
    campos: [{ id: 'posee_titulo_docente', type: 'boolean', required: true }],
  } })
  const { id } = await db.cohorte.create({ data: {
    estado: 'INSCRIPCION', anio: 2026, cupos: 1, cuposListaEspera: 1,
    postituloId: postitulo.id, formularioId: formulario.id,
  } })
  const submit = (n, cumple = true) => publicService.createInscripcionPublic({
    cohorteId: id, nombre: 'Persona', apellido: 'Ficticia', dni: String(10000000 + n),
    datosFormulario: { posee_titulo_docente: cumple },
  })
  assert.equal((await submit(0, false)).data.estado, 'RECHAZADA')
  const first = await Promise.all([submit(1), submit(1)])
  assert.deepEqual(first.map(r => r.code ?? r.data.estado).sort(), [409, 'PENDIENTE'])
  const rest = await Promise.all(Array.from({ length: 8 }, (_, i) => submit(i + 2)))
  assert.equal(rest.filter(r => r.data?.estado === 'LISTA_ESPERA').length, 1)
  assert.equal(rest.filter(r => r.code === 400).length, 7)
  assert.equal((await submit(1)).code, 409)
  const result = (await publicService.getCohortesEnInscripcion()).find(item => item.id === id)
  assert.equal(result.inscriptosTotales, 2)
  assert.equal(result.inscriptosEspera, 1)
  assert.equal(result.inscripcionHabilitada, false)
  const regular = await db.cohorte.create({ data: {
    estado: 'INSCRIPCION', anio: 2027, cupos: 1, cuposListaEspera: 0,
    postituloId: postitulo.id, formularioId: formulario.id,
  } })
  const attempts = await Promise.all(Array.from({ length: 8 }, (_, i) =>
    publicService.createInscripcionPublic({
      cohorteId: regular.id, nombre: 'Persona', apellido: 'Prueba', dni: String(10000001 + i),
      datosFormulario: { posee_titulo_docente: true },
    })))
  assert.equal(attempts.filter(r => r.data?.estado === 'PENDIENTE').length, 1)
  assert.equal(attempts.filter(r => r.code === 400).length, 7)
  assert.equal(await db.inscripto.count({ where: { cohorteId: regular.id } }), 1)
})
