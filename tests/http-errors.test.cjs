const { test } = require('node:test')
const assert = require('node:assert/strict')
const { once } = require('node:events')
const express = require('express')
require('ts-node/register/transpile-only')
const { publicController } = require('../src/modules/public/public.controller')
const { publicService } = require('../src/modules/public/public.service')
const { authController } = require('../src/modules/auth/auth.controller')
const authService = require('../src/modules/auth/auth.service')
const { errorMiddleware } = require('../src/middlewares/errorMiddleware')
const { userController } = require('../src/modules/users/user.controller')
const { userService } = require('../src/modules/users/user.service')
const { Prisma } = require('@prisma/client')

async function api(t) {
  const app = express()
  app.use(express.json())
  app.post('/login', authController.login)
  app.post('/users/:id', userController.getById)
  app.post('/cohortes/:id', publicController.createInscripcion)
  app.use(errorMiddleware)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  return (path, data) => fetch('http://127.0.0.1:' + server.address().port + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  })
}

for (const [code, status] of [['P2025', 404], ['P2002', 409], ['P2003', 409]]) {
  test('Usuarios conserva el estado HTTP sin exponer detalles de ' + code, async t => {
    const post = await api(t)
    t.mock.method(userService, 'getById', async () => {
      throw new Prisma.PrismaClientKnownRequestError('dato-interno', { code, clientVersion: 'test' })
    })
    const res = await post('/users/1', {})
    assert.equal(res.status, status)
    assert.doesNotMatch(await res.text(), /dato-interno/)
  })
}

test('La inscripción duplicada identifica el campo y el código que consume el frontend', async t => {
  const post = await api(t)
  t.mock.method(publicService, 'createInscripcionPublic', async () => ({ code: 409, error: 'Duplicado' }))
  const res = await post('/cohortes/1', { nombre: 'Ana', apellido: 'Test', dni: '12345678' })
  assert.equal(res.status, 409)
  assert.deepEqual((await res.json()).meta.details, {
    appCode: 'INSCRIPCION_DUPLICADA_COHORTE_DNI', field: 'dni', cohorteId: 1,
  })
})

test('La validación conserva el estado 400', async t => {
  const post = await api(t)
  assert.equal((await post('/cohortes/1', {})).status, 400)
})

for (const [errorCode, status] of [['P1001', 503], [undefined, 500]]) {
  test('Login oculta datos internos y correlaciona el error ' + status, async t => {
    const post = await api(t)
    const log = t.mock.method(console, 'error', () => {})
    t.mock.method(authService, 'login', async () => {
      throw Object.assign(new Error('dato-interno'), { errorCode })
    })
    const res = await post('/login', { email: 'test@example.org', password: 'dato-interno' })
    assert.equal(res.status, status)
    const body = await res.json()
    const args = log.mock.calls[0].arguments
    assert.ok(body.meta.details.requestId)
    assert.equal(args[1].requestId, body.meta.details.requestId)
    assert.doesNotMatch(JSON.stringify([args, body]), /dato-interno/)
  })
}

test('una transacción vencida devuelve 503 sin detalles internos', async t => {
  const post = await api(t)
  t.mock.method(userService, 'getById', async () => {
    throw new Prisma.PrismaClientKnownRequestError('dato-interno', {
      code: 'P2028', clientVersion: 'test', meta: { error: 'expired transaction' },
    })
  })
  const res = await post('/users/1', {})
  assert.equal(res.status, 503)
  const body = await res.json()
  assert.ok(body.meta.details.requestId)
  assert.match(body.message, /tiempo de espera/)
  assert.doesNotMatch(JSON.stringify(body), /dato-interno|P2028/)
})
