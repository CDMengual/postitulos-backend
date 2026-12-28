const { test } = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')
const { once } = require('node:events')
require('ts-node/register/transpile-only')
process.env.JWT_SECRET = require('node:crypto').randomUUID()
const db = {}
require('../src/prisma/client').default = db
const { generateToken } = require('../src/utils/generateToken')
const { errorMiddleware } = require('../src/middlewares/errorMiddleware')
const { alcanceAulas } = require('../src/modules/aulas/alcance')
const { authLoginRateLimit, accountLoginRateLimit } = require('../src/middlewares/rateLimit')

async function local(t, app) {
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  return 'http://127.0.0.1:' + server.address().port
}

test('Permisos HTTP por rol, aula e instituto con Prisma simulado', async t => {
  const app = express()
  app.use(express.json(), require('cookie-parser')())
  app.use('/cursantes', require('../src/modules/cursantes/cursante.routes').default)
  app.use('/aulas', require('../src/modules/aulas/aulas.routes').default)
  app.use('/inscripciones', require('../src/modules/inscriptos/inscripto.routes').default)
  app.use(errorMiddleware)
  const url = await local(t, app)
  const user = { id: 5, activo: true, rol: 'REFERENTE', sessionVersion: 0,
    institutoId: 10, institutosAdicionales: [{ id: 20 }] }
  db.user = { findUnique: async () => user }
  db.aula = { findUnique: async ({ where }) => ({
    institutoId: where.id, referentes: where.id === 10 ? [] : [user],
    coordinadores: [], formadores: [],
  }) }
  let changes = 0
  db.cursanteAula = { update: async () => ({ id: ++changes }) }
  db.cursante = { findMany: async () => [], count: async () => 0, update: async ({data}) => data }
  let filter
  db.inscripto = { count: async () => 0, findMany: async ({where}) => { filter = where; return [] } }
  const token = generateToken({ id: user.id, sessionVersion: 0 })
  const call = async (path, method = 'GET', data = {}) => {
    const res = await fetch(url + path, { method,
      headers: { cookie: 'auth_token=' + token, 'Content-Type': 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify(data) })
    await res.text()
    return res.status
  }
  assert.equal((await fetch(url + '/cursantes')).status, 401)
  for (const rol of ['FORMADOR', 'COORDINADOR', 'REFERENTE']) {
    user.rol = rol
    assert.equal(await call('/cursantes'), 403)
    assert.equal(await call('/cursantes/1', 'DELETE'), 403)
    assert.equal(await call('/aulas/20', 'PATCH'), 403)
    assert.equal(await call('/aulas/20', 'DELETE'), 403)
    assert.equal(await call('/aulas/20/cursantes/import', 'POST'), 403)
    assert.equal(await call('/aulas/20/cursantes', 'POST'), 403)
    assert.equal(await call('/inscripciones'), rol === 'REFERENTE' ? 200 : 403)
  }
  assert.deepEqual(filter.institutoId, { in: [10, 20] })
  assert.equal(await call('/inscripciones?institutoId=30'), 403)
  assert.deepEqual(await alcanceAulas(5, user.rol), {
    referentes: { some: { id: 5 } }, institutoId: { in: [10, 20] },
  })
  for (const id of [10, 30]) {
    const path = '/aulas/' + id + '/cursantes/1'
    assert.equal(await call(path, 'DELETE'), 403)
    assert.equal(await call(path + '/estado', 'PATCH', { estado: 'BAJA' }), 403)
  }
  assert.equal(await call('/aulas/20/cursantes/1/estado', 'PATCH', { estado: 'ACTIVO' }), 200)
  user.institutosAdicionales = []
  assert.equal(await call('/aulas/20/cursantes/1/estado', 'PATCH', { estado: 'BAJA' }), 403)
  assert.equal(changes, 1)
  user.rol = 'ADMIN'
  assert.equal(await call('/cursantes'), 200)
  assert.equal(await call('/cursantes/1', 'PATCH', { nombre: 'Ana', celular: null }), 200)
  for (const data of [{}, { dni: {} }, { inscripciones: {} }, { id: 3 }, { email: { set: null } }]) {
    assert.equal(await call('/cursantes/1', 'PATCH', data), 400)
  }
  const deleted = []
  db.$transaction = async fn => fn({
    cursanteAula: { deleteMany: async ({where}) => deleted.push(where) },
    cursante: { delete: async ({where}) => deleted.push(where) },
  })
  assert.equal(await call('/cursantes/1', 'DELETE'), 200)
  assert.deepEqual(deleted, [{ cursanteId: 1 }, { id: 1 }])
})

test('Login limita fallos por cuenta y por IP sin contabilizar éxitos', async t => {
  const app = express()
  app.set('trust proxy', 'loopback')
  app.use(express.json(), authLoginRateLimit, accountLoginRateLimit)
  app.post('/', (req, res) => res.sendStatus(req.body.ok ? 200 : 401))
  const url = await local(t, app)
  async function login(ip, email, ok = false) {
    const res = await fetch(url, { method: 'POST', body: JSON.stringify({ email, ok }),
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '192.0.2.' + ip } })
    await res.text()
    return res.status
  }
  for (let i = 1; i <= 11; i++) assert.equal(await login(1, 'abc', true), 200)
  for (let i = 1; i <= 10; i++) {
    assert.equal(await login(i, 'abc'), 401)
    assert.equal(await login(20, 'other' + i), 401)
  }
  assert.equal(await login(21, ' ABC '), 429)
  assert.equal(await login(20, 'new'), 429)
  assert.equal(await login(22, 'new'), 401)
})
