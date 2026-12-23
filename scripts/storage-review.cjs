const { createHash } = require('node:crypto')
const { PrismaClient } = require('@prisma/client')
const { createClient } = require('@supabase/supabase-js')

const WEEK = 7 * 86400000
const legacy = /^inscripciones\/([1-9]\d*)\/\d{6,12}\/(dni|titulo)\/[a-f0-9]{32}\.(pdf|jpg|png|webp)$/
const current = /^inscripciones\/([1-9]\d*)\/[a-f0-9]{64}\/(dni|titulo)\/[a-f0-9]{32}-\d{1,10}\.(pdf|jpg|png|webp)$/

// Solo metadatos. Se coteja el identificador del archivo para contemplar también
// URLs completas, rutas codificadas y respuestas históricas anidadas en JSON.
async function inventory(db, bucket, id = null) {
  return db.$queryRaw`
    WITH refs AS (
      SELECT concat_ws(' ', "dniAdjuntoUrl", "tituloAdjuntoUrl", "datosFormulario"::text) AS value
      FROM public."Inscripto"
      UNION ALL
      SELECT concat_ws(' ', "dniAdjuntoUrl", "tituloAdjuntoUrl") FROM public."CursanteAula"
    ), tokens AS (
      SELECT DISTINCT (regexp_matches(lower(value), '[0-9a-f]{32}', 'g'))[1] AS token FROM refs
    )
    SELECT o.id::text, o.name, o.version, o.created_at AS created, o.updated_at AS modified,
      o.metadata->>'size' AS size, t.token IS NOT NULL AS linked, b.public AS public
    FROM storage.objects o
    JOIN storage.buckets b ON b.id = o.bucket_id
    LEFT JOIN tokens t ON t.token = substring(o.name from '/([0-9a-f]{32})[-.]')
    WHERE o.bucket_id = ${bucket} AND (${id}::uuid IS NULL OR o.id = ${id}::uuid)
    ORDER BY o.id`
}

function review(rows, bucket, now = Date.now()) {
  const summary = { total: rows.length, bytes: 0, vinculados: 0, recientesSinVinculo: 0,
    omitidos: 0, candidatos: 0, bytesRecuperables: 0 }
  const files = []
  for (const row of rows) {
    if (row.public !== false) throw new Error('Bucket no privado')
    const size = Number(row.size)
    const validSize = row.size != null && Number.isSafeInteger(size) && size >= 0
    if (validSize) summary.bytes += size
    const match = legacy.exec(row.name) || current.exec(row.name)
    if (row.linked === true) {
      summary.vinculados++
      continue
    }
    if (!match || Number(match[1]) > 2147483647 || row.linked !== false || !validSize || !row.version || !row.id ||
        !Number.isFinite(row.created?.getTime()) || !Number.isFinite(row.modified?.getTime())) {
      summary.omitidos++
      continue
    }
    if (Math.max(row.created, row.modified) > now - WEEK) {
      summary.recientesSinVinculo++
      continue
    }
    files.push({ id: row.id, version: row.version, name: row.name, modified: row.modified,
      cohorte: Number(match[1]), tipo: match[2], size })
    summary.candidatos++
    summary.bytesRecuperables += size
  }
  const hash = createHash('sha256').update(JSON.stringify([bucket, files])).digest('hex')
  return { summary, files, hash }
}

async function apply(db, storage, bucket, plan, confirmation) {
  if (!plan.files.length || confirmation !== plan.hash) throw new Error('Vista previa inválida')
  let removed = 0
  for (const file of plan.files) {
    await db.$transaction(async tx => {
      // Mismo bloqueo que la inscripción pública. Volver a leer después de esperar.
      await tx.$queryRaw`SELECT id FROM public."Cohorte" WHERE id = ${file.cohorte} FOR UPDATE`
      const fresh = review(await inventory(tx, bucket, file.id), bucket)
      if (JSON.stringify(fresh.files[0]) !== JSON.stringify(file)) throw new Error('Cambió el archivo')
      const { data, error } = await storage.info(file.name)
      if (error || data?.id !== file.id || data.version !== file.version) throw new Error('Objeto distinto')
      const result = await storage.remove([file.name])
      if (result.error || result.data?.length !== 1 || result.data[0].name !== file.name) {
        throw new Error('No se confirmó la eliminación')
      }
    }, { isolationLevel: 'ReadCommitted', timeout: 15000 })
    removed++
    console.info('Eliminaciones confirmadas:', removed)
  }
}

async function main(args) {
  require('dotenv').config({ quiet: true })
  if (args.length && (args.length !== 2 || args[0] !== '--apply' || !/^[a-f0-9]{64}$/.test(args[1]))) {
    throw new Error('Argumentos inválidos')
  }
  const bucket = process.env.SUPABASE_BUCKET
  const client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await client.storage.getBucket(bucket)
  if (error || data?.public !== false || data.id !== bucket) throw new Error('Bucket no disponible')
  const db = new PrismaClient()
  try {
    const plan = review(await inventory(db, bucket), bucket)
    console.table([plan.summary])
    if (args.length) return await apply(db, client.storage.from(bucket), bucket, plan, args[1])
    if (plan.files.length) {
      console.table(plan.files.map(({ id, cohorte, tipo, size, modified }) => ({ id, cohorte, tipo, size, modified })))
      console.log('Identificador de revisión:', plan.hash)
    }
    console.log('Solo lectura. No se eliminaron archivos.')
  } finally {
    await db.$disconnect()
  }
}

if (require.main === module) main(process.argv.slice(2)).catch(() => {
  console.error('Proceso detenido. Verificá la configuración y repetí la vista previa antes de continuar.')
  process.exitCode = 1
})
module.exports = { review, apply }
