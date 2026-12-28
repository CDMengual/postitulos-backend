const { test } = require('node:test')
const assert = require('node:assert/strict')
const sharp = require('sharp')
const { PDFDocument } = require('pdf-lib')
require('ts-node/register/transpile-only')
const api = require('../src/lib/supabase')
const { storageService: storage } = require('../src/shared/storage/storage.service')
const { validDocument } = require('../src/shared/storage/document')
const { canAccess } = require('../src/middlewares/accessControl')
const { inscriptoController } = require('../src/modules/inscriptos/inscripto.controller')
const { inscriptoService } = require('../src/modules/inscriptos/inscripto.service')
process.env.JWT_SECRET = require('node:crypto').randomUUID()
process.env.SUPABASE_BUCKET = 'pruebas'

const input = { cohorteId: 4, dni: '12345678', tipo: 'dni', fileName: 'test.pdf', contentType: 'application/pdf' }
function mockStorage(t, blob, isPublic = false) {
  const bucket = {
    createSignedUploadUrl: async path => ({ data: { path } }),
    download: async () => ({ data: blob }),
    createSignedUrl: async () => ({ data: { signedUrl: 'temporal' } }),
  }
  t.mock.method(api, 'getSupabaseAdmin', () => ({ storage: {
    getBucket: async () => ({ data: { public: isPublic, file_size_limit: 5242880 } }),
    from: () => bucket,
  } }))
}

test('Subida vinculada a cohorte, DNI, tipo y tamaño sin publicar el DNI', async t => {
  const pdf = await PDFDocument.create()
  pdf.addPage()
  const blob = new Blob([await pdf.save()], { type: input.contentType })
  mockStorage(t, blob)
  const sign = fileSize => storage.createSignedUploadForPublicForm({ ...input, fileSize })
  const { path } = (await sign(blob.size)).data
  assert.ok(!path.split('/').includes(input.dni))
  const check = extra => storage.validateUploadedPublicPath({ ...input, path, ...extra })
  assert.equal((await check({})).data.path, path)
  for (const extra of [{ dni: '87654321' }, { tipo: 'titulo' }, { cohorteId: 2 },
    { path: (await sign(blob.size + 1)).data.path }]) {
    assert.equal((await check(extra)).code, 400)
  }
  assert.equal((await sign(5242881)).code, 400)
})

test('Imágenes decodificables y formatos coincidentes', async () => {
  for (const format of ['png', 'jpeg', 'webp']) {
    const bytes = await sharp({ create: { width: 8, height: 8, channels: 3, background: 'white' } })
      .toFormat(format).toBuffer()
    assert.equal(await validDocument(bytes, format === 'jpeg' ? 'jpg' : format), true)
    assert.equal(await validDocument(bytes, 'pdf'), false)
    assert.equal(await validDocument(bytes.subarray(0, 10), format), false)
  }
  assert.equal(await validDocument(Buffer.from('%PDF-1.4 sin contenido %%EOF'), 'pdf'), false)
})

test('No se firman enlaces si el bucket es público', async t => {
  mockStorage(t, null, true)
  await assert.rejects(storage.createSignedUploadForPublicForm({ ...input, fileSize: 124 }))
  await assert.rejects(storage.createSignedReadUrl('anterior.pdf'))
})

test('Documentos anteriores conservan lectura con vencimiento máximo de diez minutos', async t => {
  mockStorage(t)
  const result = await storage.createSignedReadUrl('inscripciones/4/12345678/dni/anterior.pdf', 86400)
  assert.equal(result.data.expiresIn, 600)
})

test('Permisos de documentos en aula según rol, asignación e instituto', async t => {
  const db = require('../src/prisma/client')
  const original = db.default
  t.after(() => { db.default = original })
  db.default = { aula: { findUnique: async () => ({
    institutoId: 8, admins: [], coordinadores: [{ id: 4 }], formadores: [{ id: 5 }],
    referentes: [{ id: 2, institutoId: 8 }, { id: 3, institutoId: 9 }],
  }) } }
  for (const [id, rol, allowed] of [[1,'ADMIN',true],[2,'REFERENTE',true],[3,'REFERENTE',false],
    [4,'COORDINADOR',false],[5,'FORMADOR',false],[6,'REFERENTE',false]]) {
    const res = { locals: {} }
    await canAccess('aula')({ params: { aulaId: '1' }, user: { id, rol } }, res, err => {
      if (id === 3 || id === 6) assert.equal(err.statusCode, 403)
      else assert.equal(err, undefined)
    })
    assert.equal(res.locals.canReadDocuments, allowed)
  }
})

test('Un referente de otro instituto no recibe el enlace de inscripción', async t => {
  t.mock.method(inscriptoService, 'getDocumentoPath', async () => ({ institutoId: 8, path: 'privado.pdf' }))
  t.mock.method(inscriptoService, 'resolveInstitutoFilterForUser', async () => 7)
  const sign = t.mock.method(storage, 'createSignedReadUrl', () => assert.fail())
  const res = { status(code) { this.code = code; return this }, json() {} }
  await inscriptoController.getDocumentoUrl({ params: { id: '1', tipo: 'dni' }, query: {} }, res)
  assert.equal(res.code, 404)
  assert.equal(sign.mock.callCount(), 0)
})
