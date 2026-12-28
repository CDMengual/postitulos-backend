const { test } = require('node:test')
const assert = require('node:assert/strict')
const bcrypt = require('bcrypt')
require('ts-node/register/transpile-only')
const prisma = {}
require('../src/prisma/client').default = prisma
const auth = require('../src/modules/auth/auth.service')
const { authMiddleware } = require('../src/middlewares/authMiddleware')
const { userService } = require('../src/modules/users/user.service')
const { userSchema } = require('../src/modules/users/user.schema')
const { generateToken } = require('../src/utils/generateToken')
process.env.JWT_SECRET = require('node:crypto').randomUUID()

const password = 'clave-de-prueba'
function account(t) {
  const row = { id: 2, email: 'demo@example.org', rol: 'ADMIN', activo: true,
    sessionVersion: 0, password: bcrypt.hashSync(password, 4) }
  const user = {
    findUnique: async () => ({ ...row }),
    count: async () => 1,
    update: async ({ data }) => {
      const { sessionVersion, ...rest } = data
      Object.assign(row, rest)
      row.sessionVersion += sessionVersion?.increment ?? 0
      return { ...row }
    },
    updateMany: async args => {
      if (!row.activo || args.where.sessionVersion !== row.sessionVersion) return { count: 0 }
      await user.update(args)
      return { count: 1 }
    },
  }
  prisma.user = user
  prisma.$transaction = fn => fn({ user })
  t.after(() => { delete prisma.user; delete prisma.$transaction })
  return row
}

async function authorize(token) {
  const req = { cookies: { auth_token: token } }
  await authMiddleware(req, { clearCookie() {} }, err => { if (err) throw err })
  return req.user
}

test('Login registra el acceso, omite campos privados y rechaza tokens anteriores a la migración', async t => {
  const row = account(t)
  const { token, user } = await auth.login(row.email, password)
  assert.ok(row.ultimoAcceso instanceof Date)
  assert.equal(user.password, undefined)
  assert.equal(user.sessionVersion, undefined)
  assert.equal((await authorize(token)).rol, 'ADMIN')
  await assert.rejects(authorize(generateToken({ id: row.id })), { statusCode: 401 })
})

test('Reactivar no recupera sesiones y la revocación manual invalida un nuevo login', async t => {
  const row = account(t)
  row.rol = 'REFERENTE'
  const old = await auth.login(row.email, password)
  await userService.setActive(2, false, 1)
  await assert.rejects(auth.login(row.email, password), { statusCode: 401 })
  await userService.setActive(2, true, 1)
  await assert.rejects(authorize(old.token), { statusCode: 401 })
  const fresh = await auth.login(row.email, password)
  await userService.revoke(2)
  await assert.rejects(authorize(fresh.token), { statusCode: 401 })
})

test('Se conserva el último administrador y se impide la baja propia', async t => {
  account(t)
  await assert.rejects(userService.setActive(2, false, 2), /propia cuenta/)
  await assert.rejects(userService.remove(2, 1), /administrador activo/)
  await assert.rejects(userService.update(2, { rol: 'REFERENTE' }, 1), /administrador activo/)
})

test('Cambiar rol o contraseña invalida el token anterior', async t => {
  const row = account(t)
  row.rol = 'REFERENTE'
  const first = await auth.login(row.email, password)
  await userService.update(2, { rol: 'FORMADOR' }, 1)
  await assert.rejects(authorize(first.token), { statusCode: 401 })
  const second = await auth.login(row.email, password)
  assert.equal((await authorize(second.token)).rol, 'FORMADOR')
  await auth.changePassword(2, password, 'otra-clave-de-prueba')
  await assert.rejects(authorize(second.token), { statusCode: 401 })
  await assert.rejects(auth.login(row.email, password), { statusCode: 401 })
})

test('La edición general ignora los campos internos de sesión', () => {
  const { payload } = userSchema.parseUpdate({ id: '2' }, {
    nombre: 'Ana', activo: true, sessionVersion: 0, ultimoAcceso: null,
  })
  assert.deepEqual(payload, { nombre: 'Ana' })
})

test('Logout revoca solo la sesión actual, incluso con dos logins en el mismo segundo', async t => {
  const row = account(t)
  const { authController } = require('../src/modules/auth/auth.controller')
  const revoked = new Set()
  prisma.user.findUnique = async ({ where }) =>
    revoked.has(where.sesionesRevocadas?.none.jti) ? null : { ...row }
  prisma.sesionRevocada = {
    deleteMany: async () => ({}),
    upsert: async ({ create }) => { revoked.add(create.jti) },
  }
  prisma.$transaction = queries => Promise.all(queries)
  t.after(() => { delete prisma.sesionRevocada })
  const first = await auth.login(row.email, password)
  const second = await auth.login(row.email, password)
  assert.notEqual(first.token, second.token)
  const res = { clearCookie() {}, status() { return this }, json() {} }
  await authController.logout({ cookies: { auth_token: first.token } }, res)
  await assert.rejects(authorize(first.token), { statusCode: 401 })
  assert.equal((await authorize(second.token)).id, row.id)
})
