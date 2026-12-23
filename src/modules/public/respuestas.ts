import { Prisma } from '@prisma/client'
import { BadRequestError } from '../../errors/app-error'

export interface SolicitudPublica {
  cohorteId: number
  nombre: string
  apellido: string
  dni: string
  email?: string | null
  celular?: string | null
  datosFormulario?: unknown
  dniAdjuntoUrl?: string | null
  tituloAdjuntoUrl?: string | null
}

const niveles = ['Inicial', 'Primario', 'Secundario', 'Superior', 'Educación Especial',
  'Educación de Jóvenes y Adultos', 'Educación Artística', 'Educación Técnico Profesional', 'Otra modalidad']

const empty = (value: unknown) => value == null ||
  (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && !value.length)

export async function validarRespuestas(campos: unknown, input: SolicitudPublica, tx: Prisma.TransactionClient) {
  if (!Array.isArray(campos) || !campos.length) {
    throw new BadRequestError('La cohorte no tiene un formulario disponible')
  }
  const raw = (input.datosFormulario ?? {}) as Record<string, unknown>
  const respuestas: Record<string, Prisma.InputJsonValue> = Object.create(null)
  const principales: Record<string, unknown> = {
    dni: input.dni, nombre: input.nombre, apellido: input.apellido, email: input.email, celular: input.celular,
  }
  const visibles = campos.filter(c => c?.id !== 'region_residencia')
  for (const [index, campo] of visibles.entries()) {
    const key = String(campo.id || 'campo_' + index)
    const id = key.trim().toLowerCase()
    const label = campo.label || key
    const principal = Object.prototype.hasOwnProperty.call(principales, id)
    let value = principal ? principales[id] : raw[key]
    if (id === 'distrito_residencia') value = raw.distritoId ?? raw.distrito_residencia
    if (campo.type === 'file') {
      // Solo las rutas verificadas por el controlador acreditan un archivo.
      value = id.includes('dni') ? input.dniAdjuntoUrl : id.includes('titulo') ? input.tituloAdjuntoUrl : null
    }
    if (empty(value)) {
      if (campo.required) throw new BadRequestError('Completá el campo obligatorio: ' + label)
      continue
    }
    if (principal || campo.type === 'file') continue
    const invalid = () => new BadRequestError('Revisá el campo: ' + label)
    if (id === 'distrito_residencia') {
      if (!['string', 'number'].includes(typeof value) || !/^[1-9]\d{0,8}$/.test(String(value))) throw invalid()
      const distrito = await tx.distrito.findUnique({
        where: { id: Number(value) }, select: { id: true, regionId: true },
      })
      if (!distrito) throw invalid()
      respuestas.distrito_residencia = distrito.id
      respuestas.region_residencia = distrito.regionId
    } else if (campo.type === 'boolean') {
      if (typeof value !== 'boolean') throw invalid()
      respuestas[key] = value
    } else if (campo.type === 'number') {
      if (typeof value !== 'number' && typeof value !== 'string') throw invalid()
      const number = Number(String(value).replace(',', '.'))
      if (!Number.isFinite(number)) throw invalid()
      respuestas[key] = number
    } else if (campo.type === 'select') {
      const options = id === 'nivel_desempenio' ? niveles : campo.options
      const values = campo.multiple ? value : [value]
      if (!Array.isArray(values) || !Array.isArray(options) ||
          values.some(item => typeof item !== 'string' || !options.includes(item))) throw invalid()
      respuestas[key] = campo.multiple ? [...new Set(values)] : values[0]
    } else {
      if (typeof value !== 'string') throw invalid()
      if (campo.type === 'email' && !/^[^\s@]+@[^\s@]+$/.test(value.trim())) throw invalid()
      respuestas[key] = value.trim()
    }
  }
  return respuestas
}
