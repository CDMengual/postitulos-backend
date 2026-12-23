import { documentPath, parseDocumentPath, validDocument } from './document'
import { getSupabaseAdmin, getSupabaseBucket } from '../../lib/supabase'

const MIME_TO_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

const EXT_TO_MIME: Record<string, string[]> = {
  pdf: ['application/pdf'],
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
  png: ['image/png'],
  webp: ['image/webp'],
}

const DEFAULT_MAX_FILE_SIZE = 8 * 1024 * 1024

export type PublicDocumentType = 'dni' | 'titulo'

const normalizeDni = (dni: string) => String(dni || '').replace(/\D/g, '')

const parseMaxFileSize = () => {
  const raw = process.env.PUBLIC_UPLOAD_MAX_BYTES
  const parsed = Number(raw)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MAX_FILE_SIZE
}

const extractExtension = (fileName: string) => {
  const clean = String(fileName || '').trim().toLowerCase()
  const parts = clean.split('.')
  if (parts.length < 2) return null
  return parts.pop() || null
}

async function privateBucketLimit() {
  const { data, error } = await getSupabaseAdmin().storage.getBucket(getSupabaseBucket())
  if (error || data?.public !== false) throw new Error('Storage privado no disponible')
  return Math.min(parseMaxFileSize(), data.file_size_limit ?? Infinity)
}

const getAllowedMimeTypes = () => Object.keys(MIME_TO_EXT)

const isSupportedTipo = (value: string): value is PublicDocumentType =>
  value === 'dni' || value === 'titulo'

export const storageService = {
  getAllowedMimeTypes,
  isSupportedTipo,

  async createSignedUploadForPublicForm(params: {
    cohorteId: number
    dni: string
    tipo: PublicDocumentType
    fileName: string
    contentType: string
    fileSize: number
  }) {
    const dni = normalizeDni(params.dni)
    if (!dni || dni.length < 6 || dni.length > 12) {
      return { error: 'DNI invalido para generar la subida', code: 400 as const }
    }

    const maxFileSize = await privateBucketLimit()
    if (!Number.isSafeInteger(params.fileSize) || params.fileSize <= 0) {
      return { error: 'Debe enviar fileSize valido', code: 400 as const }
    }
    if (params.fileSize > maxFileSize) {
      return {
        error: `El archivo supera el límite de ${maxFileSize / 1048576} MiB.`,
        code: 400 as const,
      }
    }

    const contentType = String(params.contentType || '').toLowerCase().trim()
    if (!getAllowedMimeTypes().includes(contentType)) {
      return {
        error: `Tipo de archivo no permitido. Permitidos: ${getAllowedMimeTypes().join(', ')}`,
        code: 400 as const,
      }
    }

    const extensionFromName = extractExtension(params.fileName || '')
    if (!extensionFromName || !Array.isArray(EXT_TO_MIME[extensionFromName]) ||
        !EXT_TO_MIME[extensionFromName].includes(contentType)) {
      return { error: 'La extension del archivo no coincide con su contentType', code: 400 as const }
    }

    const extension = MIME_TO_EXT[contentType]
    const path = documentPath(params.cohorteId, dni, params.tipo, extension, params.fileSize)
    const supabase = getSupabaseAdmin()
    const bucket = getSupabaseBucket()

    const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path)
    if (error || !data) {
      return { error: 'No se pudo generar URL firmada de subida', code: 500 as const }
    }

    return {
      data: {
        bucket,
        path: data.path,
        token: data.token,
        signedUrl: data.signedUrl,
        contentType,
        maxFileSize,
      },
    }
  },

  async validateUploadedPublicPath(params: {
    path: string
    cohorteId: number
    dni: string
    tipo: PublicDocumentType
  }) {
    const path = String(params.path || '').trim()
    const dni = normalizeDni(params.dni)
    if (!path) return { error: 'Ruta de archivo vacia', code: 400 as const }
    if (!dni || dni.length < 6 || dni.length > 12) {
      return { error: 'DNI invalido', code: 400 as const }
    }

    const expected = parseDocumentPath(path, params.cohorteId, dni, params.tipo)
    if (!expected || !expected.size || expected.size > await privateBucketLimit()) {
      return { error: 'Adjunto inválido. Volvé a subir el archivo.', code: 400 as const }
    }
    const storage = getSupabaseAdmin().storage.from(getSupabaseBucket())
    const { data, error } = await storage.download(path)
    if (error || !data) return { error: 'No se pudo verificar el adjunto. Volvé a intentar.', code: 503 as const }
    if (data.size !== expected.size || !EXT_TO_MIME[expected.ext].includes(data.type) ||
        !await validDocument(Buffer.from(await data.arrayBuffer()), expected.ext)) {
      return { error: 'El contenido o el tamaño del adjunto no coincide con el archivo declarado.', code: 400 as const }
    }
    return { data: { path } }
  },

  async createSignedReadUrl(path: string, expiresIn = 60 * 10) {
    const cleanPath = String(path || '').trim()
    // Imported documents stay hosted at their original HTTP(S) location.
    if (/^https?:\/\//i.test(cleanPath)) {
      try {
        const externalUrl = new URL(cleanPath)
        return { data: { bucket: 'external', path: cleanPath, signedUrl: externalUrl.href, expiresIn: 0 } }
      } catch { return { error: 'URL de documento invalida', code: 400 as const } }
    }
    if (!cleanPath) {
      return { error: 'Ruta de archivo vacia', code: 400 as const }
    }

    const supabase = getSupabaseAdmin()
    const bucket = getSupabaseBucket()
    await privateBucketLimit()
    const seconds = Number.isSafeInteger(expiresIn) && expiresIn > 0 ? Math.min(expiresIn, 600) : 600

    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(cleanPath, seconds)
    if (error || !data?.signedUrl) {
      return { error: 'No se pudo generar URL firmada de lectura', code: 500 as const }
    }

    return {
      data: {
        bucket,
        path: cleanPath,
        signedUrl: data.signedUrl,
        expiresIn: seconds,
      },
    }
  },
}
