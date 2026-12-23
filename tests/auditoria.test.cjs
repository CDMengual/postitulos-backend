const { test } = require('node:test')
const assert = require('node:assert/strict')
const { once } = require('node:events')
const express = require('express')
const cookieParser = require('cookie-parser')
require('ts-node/register/transpile-only')
const client = require('../src/prisma/client')
const events = []
client.default = {
  $queryRaw: async () => [],
  eventoAuditoria: {
    create: async ({ data }) => { events.push(data) },
    findMany: async () => events, count: async () => events.length, groupBy: async () => [],
  },
  user: {
    findUnique: ({ where }) => ({ id: where.id, activo: true, sessionVersion: 1,
      rol: where.id === 1 ? 'ADMIN' : 'REFERENTE' }),
    findMany: async () => [],
  },
  $transaction: queries => Promise.all(queries),
}
const { auditMiddleware, operacion } = require('../src/modules/auditoria/eventos')
const { auditoriaRoutes, filtros } = require('../src/modules/auditoria/auditoria.routes')
const { sendSuccess, sendError } = require('../src/shared/http/response')
const { errorMiddleware } = require('../src/middlewares/errorMiddleware')
const { generateToken } = require('../src/utils/generateToken')
process.env.JWT_SECRET = require('node:crypto').randomUUID()

async function api(t) {
  events.length = 0
  const app = express()
  app.use(cookieParser(), express.json(), auditMiddleware)
  app.use('/api/auditoria', auditoriaRoutes)
  app.use('/api/formularios', require('../src/modules/formularios').formularioRoutes)
  app.post('/api/auth/login', (req, res) => sendError(res, 'Error', 401))
  app.post('/api/public/cohortes/:id/inscripciones', (req, res) =>
    sendSuccess(res, 'OK', { id: 42, estado: 'PENDIENTE', dni: 'privado' }, null, 201))
  app.use((req, res, next) => {
    req.user = { id: 7, rol: 'ADMIN', email: 'privado@example.org' }
    next()
  })
  app.patch('/api/users/:id/estado', (req, res) => sendSuccess(res, 'OK', { activo: false }))
  app.get('/api/inscripciones/:id/documentos/:tipo/url', (req, res) =>
    sendSuccess(res, 'OK', { signedUrl: 'privado', path: 'privado' }))
  app.patch('/api/inscripciones/:id/documentos/:tipo', (req,res) =>
    sendSuccess(res,'OK',{anterior:null,revision:'VERIFICADO'}))
  app.use(errorMiddleware)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  return (path, options) => fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, options)
}

test('Solo ADMIN modifica formularios y el registro no guarda las preguntas', async t => {
  const request = await api(t)
  const headers = id => ({Cookie:'auth_token='+generateToken({id,sessionVersion:1}),'Content-Type':'application/json'})
  for (const method of ['POST','PATCH','DELETE']) {
    assert.equal((await request(method==='POST'?'formularios':'formularios/1',{method,headers:headers(2)})).status,403)
  }
  t.mock.method(client.default,'$transaction', async fn => fn({
    formulario:{create:async ({data})=>({...data,id:8})},
  }))
  const body = JSON.stringify({nombre:'Prueba',origenId:3,campos:['dni','nombre','apellido'].map(id=>({id,type:'text',label:'Pregunta privada'}))})
  assert.equal((await request('formularios',{method:'POST',headers:headers(1),body})).status,201)
  assert.equal(events.at(-1).accion,'Duplicación')
  assert.equal(events.at(-1).registroId,8)
  assert.ok(!JSON.stringify(events).includes('Pregunta privada'))
})

test('Auditoría solo admite administradores y no registra su propia consulta', async t => {
  const request = await api(t)
  const session = id => ({ headers: { Cookie: 'auth_token=' + generateToken({ id, sessionVersion: 1 }) } })
  assert.equal((await request('auditoria')).status, 401)
  assert.equal((await request('auditoria', session(2))).status, 403)
  const ok = await request('auditoria', session(1))
  assert.equal(ok.status, 200)
  assert.match(ok.headers.get('cache-control'), /no-store/)
  assert.equal((await ok.json()).data.total, 0)
  assert.equal(events.length, 0)
})

test('Se guardan actor, acción y registro sin incluir secretos, rutas ni respuestas', async t => {
  const request = await api(t)
  await request('auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'privado', email: 'privado' }) })
  await request('users/2/estado', { method: 'PATCH' })
  await request('inscripciones/45/documentos/dni/url?token=privado')
  await request('public/cohortes/8/inscripciones', { method: 'POST' })
  assert.deepEqual(events.map(e => [e.usuarioId, e.registroId, e.codigo]), [
    [null, null, 401], [7, 2, 200], [7, 45, 200], [null, 42, 201],
  ])
  assert.equal(events[1].detalle, 'Cuenta desactivada')
  assert.equal(events[2].accion, 'Emisión de enlace')
  assert.equal(events[3].detalle, 'Cohorte #8 · PENDIENTE')
  assert.doesNotMatch(JSON.stringify(events), /privado|token|password|signedUrl/)
})

test('El filtro comprende todo el día argentino y valida límites, fechas y usuarios', () => {
  const { where } = filtros({ desde: '2026-12-31', hasta: '2026-12-31', usuarioId: '5', resultado: 'error' })
  assert.equal(where.fecha.gte.toISOString(), '2026-12-31T03:00:00.000Z')
  assert.equal(where.fecha.lt.toISOString(), '2027-01-01T03:00:00.000Z')
  assert.equal(where.usuarioId, 5)
  assert.deepEqual(where.codigo, { gte: 400 })
  for (const invalid of [{ page: '-1' }, { limit: '101' }, { usuarioId: 'x' }, { desde: '2026-02-30' },
    { desde: '2027-01-01', hasta: '2026-12-30' }]) {
    assert.throws(() => filtros(invalid), { statusCode: 400 })
  }
})

test('La revisión de adjuntos y las asignaciones tienen acciones identificables', () => {
  assert.equal(operacion('PATCH', '/api/inscripciones/9/documentos/titulo').accion, 'Revisión de documento')
  assert.equal(operacion('POST', '/api/cursantes/5/asignar-aula').registroId, 5)
  assert.equal(operacion('GET', '/api/users'), undefined)
  assert.equal(operacion('POST', '/api/inscripciones/import/preview'), undefined)
})

test('Búsqueda privada por DNI o correo, acotada a cada entidad y sin grabar consultas', async t => {
  const request = await api(t)
  const headers = id => ({ Cookie: 'auth_token=' + generateToken({ id, sessionVersion: 1 }), 'Content-Type':'application/json' })
  const buscar = (caso, id=1) => request('auditoria/buscar?opciones=0', {method:'POST',headers:headers(id),body:JSON.stringify({caso})})
  assert.equal((await buscar('12345678',2)).status,403)
  assert.equal((await buscar('')).status,400)
  assert.equal((await request('auditoria/actividad/2',{headers:headers(2)})).status,403)
  let where
  t.mock.method(client.default, '$queryRaw', async () => [{tipo:'i',id:184},{tipo:'c',id:18}])
  t.mock.method(client.default.eventoAuditoria,'findMany',async q => {where=q.where; return []})
  for (const caso of ['12.345.678','demo@example.invalid']) {
    assert.equal((await buscar(caso)).status,200)
    assert.deepEqual(where.AND.OR[0],{modulo:'Inscripciones',registroId:{in:[184]}})
    assert.deepEqual(where.AND.OR[1],{modulo:'Cursantes',registroId:{in:[18]}})
    assert.equal(where.AND.OR[2].OR[1].detalle.startsWith,'Cursante #18 · ')
  }
  assert.equal(events.length,0)
})

test('La revisión permite identificar el cambio y su responsable', async t => {
  const request = await api(t)
  await request('inscripciones/184/documentos/titulo',{method:'PATCH'})
  assert.equal(events[0].detalle,'Título · Sin revisión → VERIFICADO')
  assert.equal(events[0].usuarioId,7)
  assert.equal(events[0].registroId,184)
})

test('Seguimiento solo para ADMIN, sin duplicar la carga de dos referentes del instituto', async t => {
  const request = await api(t)
  const get = id => request('auditoria/seguimiento', {headers:{Cookie:'auth_token='+generateToken({id,sessionVersion:1})}})
  assert.equal((await get(2)).status,403)
  const carga = [{institutoId:8, cohorteId:3, verificadas:4, pendientes:6, exentas:1}]
  t.mock.method(client.default,'$queryRaw', async query => query.join('').includes('FROM "Inscripto"') ? carga :
    [{usuarioId:2, ingresos:1, casos:3, revisiones:5, verificadas:2}])
  t.mock.method(client.default.user,'findMany', async () => [2,3].map(id=>({
    id, nombre:'Demo', apellido:String(id), institutoId:8, instituto:{nombre:'Instituto'}, activo:true,
  })))
  const response = await get(1)
  assert.equal(response.status,200)
  const {data} = await response.json()
  assert.deepEqual(data.carga,carga)
  assert.deepEqual(data.referentes.map(u=>u.casos),[3,0])
  assert.equal(events.length,0)
})
