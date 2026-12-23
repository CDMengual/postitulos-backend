const { test } = require('node:test')
const assert = require('node:assert/strict')
require('ts-node/register/transpile-only')
const { publicSchema } = require('../src/modules/public/public.schema')
const { validarRespuestas } = require('../src/modules/public/respuestas')
const { BASE_CAMPOS_COMUNES } = require('../prisma/formularios.shared')
const tx = { distrito: { findUnique: async ({ where }) => where.id === 7 ? { id: 7, regionId: 3 } : null } }
const campos = [...BASE_CAMPOS_COMUNES,
  { id: 'posee_titulo_docente', type: 'boolean', required: true },
  { id: 'opciones', type: 'select', multiple: true, options: ['A', 'B'] },
]
const datosFormulario = { distritoId: 7, regionId: 88, posee_titulo_docente: false, opciones: ['A'] }
const input = {
  nombre: 'Ana', apellido: 'Prueba', dni: '00.123.456', celular: '123456',
  email: 'ana@example.org', dniAdjuntoUrl: 'dni.pdf', tituloAdjuntoUrl: 'titulo.pdf', datosFormulario,
}

test('Normalización de DNI, correo y estructura de respuestas', () => {
  const parse = changes => publicSchema.parseCreateInscripcion({ id: '2' }, { ...input, ...changes })
  assert.equal(parse({}).dni, '00123456')
  for (const value of [{ dni: 'abc123456' }, { email: 'invalido' }, { datosFormulario: [] }]) {
    assert.throws(() => parse(value), { statusCode: 400 })
  }
})

test('Un no explícito es una respuesta y la región se obtiene del distrito', async () => {
  const result = await validarRespuestas(campos, input, tx)
  assert.equal(result.posee_titulo_docente, false)
  assert.equal(result.region_residencia, 3)
  assert.equal(result.distrito_residencia, 7)
})

test('Los campos requeridos se comprueban con el formulario vigente', async () => {
  for (const field of ['dniAdjuntoUrl', 'tituloAdjuntoUrl', 'email', 'celular']) {
    await assert.rejects(validarRespuestas(campos, { ...input, [field]: null }, tx), { statusCode: 400 })
  }
  const sinArchivos = campos.filter(c => c.type !== 'file')
  await validarRespuestas(sinArchivos, { ...input, dniAdjuntoUrl: null, tituloAdjuntoUrl: null }, tx)
})

test('Se rechazan distritos inexistentes, opciones ajenas y booleanos inválidos', async () => {
  for (const value of [{ distritoId: 9 }, { opciones: ['C'] }, { posee_titulo_docente: 'no' }]) {
    await assert.rejects(validarRespuestas(campos, {
      ...input, datosFormulario: { ...datosFormulario, ...value },
    }, tx), { statusCode: 400 })
  }
})
