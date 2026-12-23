import { BadRequestError } from '../../errors/app-error'
import {
  parseOptionalTrimmedString,
  parseRequiredPositiveInt,
  parseRequiredTrimmedString,
} from '../../shared/validation/common'
import { storageService, type PublicDocumentType } from '../../shared/storage/storage.service'

const normalizeDni = (value: string) => {
  const dni = value.replace(/[.\s-]/g, '')
  if (!/^\d{6,12}$/.test(dni)) throw new BadRequestError('Debe enviar un DNI válido')
  return dni
}

const parseTipoDocumento = (value: unknown, field = 'tipo') => {
  const tipo = parseRequiredTrimmedString(value, field).toLowerCase()
  if (!storageService.isSupportedTipo(tipo)) {
    throw new BadRequestError('tipo invalido. Valores permitidos: dni, titulo')
  }

  return tipo as PublicDocumentType
}

const parseOptionalAttachmentPath = (value: unknown) => {
  const normalized = parseOptionalTrimmedString(value)
  return normalized || null
}

export const publicSchema = {
  parseCohorteId(params: Record<string, unknown>) {
    return parseRequiredPositiveInt(params.id, 'cohorteId')
  },

  parseSignUpload(params: Record<string, unknown>, body: Record<string, unknown>) {
    const fileSize = Number(body.fileSize)
    if (!Number.isFinite(fileSize) || fileSize <= 0) {
      throw new BadRequestError('Debe enviar fileSize valido')
    }

    return {
      cohorteId: parseRequiredPositiveInt(params.id, 'cohorteId'),
      dni: normalizeDni(parseRequiredTrimmedString(body.dni, 'dni')),
      tipo: parseTipoDocumento(body.tipo),
      fileName: parseRequiredTrimmedString(body.fileName, 'fileName'),
      contentType: parseRequiredTrimmedString(body.contentType, 'contentType'),
      fileSize,
    }
  },

  parseCreateInscripcion(params: Record<string, unknown>, body: Record<string, unknown>) {
    const cohorteIdRaw = params.id ?? body.cohorteId
    const cohorteId = parseRequiredPositiveInt(cohorteIdRaw, 'cohorteId')
    const nombre = parseRequiredTrimmedString(body.nombre, 'nombre')
    const apellido = parseRequiredTrimmedString(body.apellido, 'apellido')
    const dni = normalizeDni(parseRequiredTrimmedString(body.dni, 'dni'))

    const email = parseOptionalTrimmedString(body.email)
    if (email && !/^[^\s@]+@[^\s@]+$/.test(email)) {
      throw new BadRequestError('Ingresá un correo electrónico válido')
    }
    if (body.datosFormulario != null && (typeof body.datosFormulario !== 'object' || Array.isArray(body.datosFormulario))) {
      throw new BadRequestError('Las respuestas del formulario no son válidas')
    }

    return {
      cohorteId,
      nombre,
      apellido,
      dni,
      email: email || null,
      celular: parseOptionalTrimmedString(body.celular) || null,
      datosFormulario: body.datosFormulario ?? null,
      dniAdjuntoUrl: parseOptionalAttachmentPath(body.dniAdjuntoPath ?? body.dniAdjuntoUrl),
      tituloAdjuntoUrl: parseOptionalAttachmentPath(body.tituloAdjuntoPath ?? body.tituloAdjuntoUrl),
    }
  },
}
