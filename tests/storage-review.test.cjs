const { test } = require('node:test')
const assert = require('node:assert/strict')
const { review, apply } = require('../scripts/storage-review.cjs')

const bucket = 'pruebas'
const old = new Date('2025-01-01T00:00:00Z')
const file = {
  id: 'uno', version: 'v1', size: '512', public: false, linked: false,
  created: old, modified: old,
  name: 'inscripciones/3/12345678/dni/' + 'a'.repeat(32) + '.pdf',
}
const other = {
  ...file, id: 'dos', size: '100',
  name: 'inscripciones/4/' + 'b'.repeat(64) + '/titulo/' + 'c'.repeat(32) + '-100.png',
}

test('El resumen distingue formatos conocidos, referencias, recientes y metadatos incompletos', () => {
  const plan = review([file, other, { ...file, linked: true }, { ...file, modified: new Date() },
    { ...file, name: 'otro/directorio' }, { ...file, version: null }, { ...file, modified: null },
    { ...file, linked: undefined }], bucket)
  assert.equal(plan.summary.vinculados, 1)
  assert.equal(plan.summary.recientesSinVinculo, 1)
  assert.equal(plan.summary.omitidos, 4)
  assert.equal(plan.summary.candidatos, 2)
  assert.equal(plan.summary.bytesRecuperables, 612)
  assert.throws(() => review([{ ...file, public: true }], bucket))
})

function fixtures(current, version = file.version) {
  const removed = []
  const db = {
    $transaction: fn => fn({ $queryRaw: async sql =>
      sql[0].includes('FOR UPDATE') ? [{ id: 3 }] : [current] }),
  }
  const storage = {
    info: async () => ({ data: { id: file.id, version } }),
    remove: async paths => {
      removed.push(...paths)
      return { data: paths.map(name => ({ name })) }
    },
  }
  return { db, storage, removed }
}

test('No permite aplicar una revisión diferente o sin confirmación', async () => {
  const plan = review([file], bucket)
  const { db, storage, removed } = fixtures(file)
  for (const token of [undefined, review([other], bucket).hash, review([file], 'otro').hash]) {
    await assert.rejects(apply(db, storage, bucket, plan, token))
  }
  assert.deepEqual(removed, [])
})

test('Se conserva el archivo si cambia la versión o aparece una referencia', async () => {
  const plan = review([file], bucket)
  for (const mock of [fixtures({ ...file, linked: true }), fixtures({ ...file, version: 'v2' }),
    fixtures(file, 'v2'), fixtures({ ...file, modified: new Date() })]) {
    await assert.rejects(apply(mock.db, mock.storage, bucket, plan, plan.hash))
    assert.deepEqual(mock.removed, [])
  }
})

test('Solo solicita borrar el candidato confirmado en el almacenamiento simulado', async () => {
  const plan = review([file, { ...other, linked: true }], bucket)
  const { db, storage, removed } = fixtures(file)
  await apply(db, storage, bucket, plan, plan.hash)
  assert.deepEqual(removed, [file.name])
})
