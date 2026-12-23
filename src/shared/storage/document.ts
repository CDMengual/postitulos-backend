import { createHmac, randomBytes } from 'node:crypto'
import { PDFDocument } from 'pdf-lib'
import sharp from 'sharp'

// La firma vincula el archivo a la solicitud sin incluir el DNI en la ruta.
function tag(cohorte: number, dni: string, tipo: string, file: string) {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error('Falta la clave de firma')
  return createHmac('sha256', secret)
    .update(JSON.stringify(['documento-v1', cohorte, dni, tipo, file]))
    .digest('hex')
}

export function documentPath(cohorte: number, dni: string, tipo: string, ext: string, size: number) {
  const file = randomBytes(16).toString('hex') + '-' + size + '.' + ext
  return ['inscripciones', cohorte, tag(cohorte, dni, tipo, file), tipo, file].join('/')
}

export function parseDocumentPath(path: string, cohorte: number, dni: string, tipo: string) {
  const match = /^inscripciones\/(\d+)\/([a-f0-9]{64})\/(dni|titulo)\/([a-f0-9]{32}-(\d{1,10})\.(pdf|jpg|png|webp))$/.exec(path)
  if (!match || match[1] !== String(cohorte) || match[3] !== tipo ||
      match[2] !== tag(cohorte, dni, tipo, match[4])) return null
  return { size: Number(match[5]), ext: match[6] }
}

export async function validDocument(bytes: Buffer, ext: string) {
  try {
    if (ext === 'pdf') {
      if (!bytes.subarray(0, 5).equals(Buffer.from('%PDF-')) ||
          !bytes.subarray(-1024).includes('%%EOF')) return false
      const pdf = await PDFDocument.load(bytes, { throwOnInvalidObject: true, updateMetadata: false })
      return pdf.getPageCount() > 0
    }
    const image = sharp(bytes, { limitInputPixels: 40_000_000, failOn: 'warning' })
    const metadata = await image.metadata()
    if (metadata.format !== (ext === 'jpg' ? 'jpeg' : ext) || (metadata.pages ?? 1) > 1) return false
    await image.resize(32, 32, { fit: 'inside' }).raw().toBuffer()
    return true
  } catch {
    return false
  }
}
