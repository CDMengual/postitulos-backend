import { AppError, BadRequestError, NotFoundError } from '../../errors/app-error'
import prisma from '../../infrastructure/database/prisma'

import { BASE_CAMPOS_COMUNES } from './base'

const comunes = new Set(BASE_CAMPOS_COMUNES.map(c => c.id))
const tipos = new Map([['posee_titulo_docente', 'boolean'], ['requisitos_prioritarios', 'select']])

function texto(value: unknown, max: number, nombre: string) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max)
    throw new BadRequestError('Revisá ' + nombre + ' (hasta ' + max + ' caracteres)')
  return value.trim()
}

export function parseFormulario(body: Record<string, unknown>) {
  const nombre = texto(body?.nombre, 160, 'el nombre')
  const descripcion = body.descripcion ? texto(body.descripcion, 2000, 'la descripción') : null
  const postituloId = body.postituloId ?? null
  if (postituloId !== null && (typeof postituloId !== 'number' || !Number.isInteger(postituloId) || postituloId < 1 || postituloId > 2147483647))
    throw new BadRequestError('Postítulo inválido')
  if (!Array.isArray(body.campos) || body.campos.length > 80) throw new BadRequestError('Se admiten hasta 80 preguntas')
  const ids = new Set<string>()
  let reglas = 'formulario'
  const adicionales = body.campos.filter((value: unknown) => {
    if (!value || typeof value !== 'object') throw new BadRequestError('Pregunta inválida')
    const c = value as Record<string, unknown>
    const id = texto(c.id, 64, 'el identificador')
    if (ids.has(id)) throw new BadRequestError('Identificador repetido: ' + id)
    ids.add(id)
    if (id === 'dni' && c.reglas === 'postitulo') reglas = 'postitulo'
    return !comunes.has(id)
  }).map((c: Record<string, unknown>, index: number) => {
    const id = texto(c.id, 64, 'el identificador')
    const label = texto(c.label, 500, 'la pregunta ' + (index + 1))
    const type = texto(c.type, 12, 'el tipo')
    if (!(tipos.has(id) ? tipos.get(id) === type :
      /^preg_[a-z0-9_]+$/.test(id) && ['text','number','date','textarea','email','select','boolean'].includes(type)))
      throw new BadRequestError('Identificador repetido o tipo incompatible en ' + label)
    const multiple = c.multiple === true
    const excluyente = c.excluyente === true
    const prioritario = c.prioritario === true
    if ((excluyente && type !== 'boolean') || ((multiple || prioritario) && type !== 'select'))
      throw new BadRequestError('Configuración incompatible en ' + label)
    let options: string[] | undefined
    if (type === 'select') {
      if (!Array.isArray(c.options) || !c.options.length || c.options.length > 100)
        throw new BadRequestError('Indicá entre 1 y 100 opciones para ' + label)
      options = c.options.map(o => texto(o, 300, 'las opciones de ' + label))
      if (new Set(options.map(o => o.toLowerCase())).size !== options.length)
        throw new BadRequestError('Hay opciones repetidas en ' + label)
    }
    return {
      id, label, type, required: excluyente || c.required === true,
      ...(options ? { options, multiple, prioritario } : {}),
      ...(excluyente ? { excluyente } : {}),
    }
  })
  if (['dni','nombre','apellido'].some(key => !ids.has(key))) throw new BadRequestError('Se requieren nombre, apellido y DNI')
  if (reglas === 'postitulo' &&
    (!adicionales.some(c => c.id === 'posee_titulo_docente' && c.required) ||
     !adicionales.some(c => c.id === 'requisitos_prioritarios' && c.multiple)))
    throw new BadRequestError('Conservá los requisitos originales o cambiá a reglas del formulario')
  const campos = [...BASE_CAMPOS_COMUNES.map(c => c.id === 'dni' ? { ...c, reglas } : c), ...adicionales]
  if (campos.length > 80) throw new BadRequestError('Se admiten hasta 80 preguntas en total')
  return { nombre, descripcion, postituloId, campos }
}

export function evaluarReglas(campos: unknown, respuestas: Record<string, unknown>) {
  if (!Array.isArray(campos) || !campos.some(c => c?.id === 'dni' && c.reglas === 'formulario')) return null
  let prioridad = 0
  for (const c of campos) {
    const valor = respuestas[c.id]
    if (c.excluyente && valor !== true) return {
      estado: 'RECHAZADA' as const, prioridad: 0, observaciones: 'No cumple el requisito excluyente: ' + c.label,
    }
    if (c.prioritario && valor) prioridad += Array.isArray(valor) ? valor.length : 1
  }
  return { estado: 'PENDIENTE' as const, prioridad, observaciones: null }
}

export async function escribirFormulario(id: number | null, body?: Record<string, unknown>) {
  const data = body === undefined ? null : parseFormulario(body)
  return prisma.$transaction(async tx => {
    if (data?.postituloId && !await tx.postitulo.findUnique({ where: { id: data.postituloId }, select: { id: true } }))
      throw new BadRequestError('El postítulo no existe')
    if (id === null) {
      if (!data) throw new BadRequestError('Faltan los datos del formulario')
      return tx.formulario.create({ data })
    }
    const [original] = await tx.$queryRaw<{ updatedAt: Date }[]>`SELECT "updatedAt" FROM "Formulario" WHERE id = ${id} FOR UPDATE`
    if (!original) throw new NotFoundError('Formulario no encontrado')
    const vinculadas = await tx.$queryRaw<{ id: number }[]>`SELECT id FROM "Cohorte" WHERE "formularioId" = ${id} ORDER BY id FOR UPDATE`
    if (!data) {
      if (vinculadas.length) throw new AppError('El formulario está asociado a una cohorte', 409)
      return tx.formulario.delete({ where: { id } })
    }
    if (original.updatedAt.toISOString() !== body?.updatedAt)
      throw new AppError('El formulario cambió. Actualizá la página antes de editar.', 409)
    if (vinculadas.length && await tx.inscripto.findFirst({
      where: { cohorteId: { in: vinculadas.map(c => c.id) } }, select: { id: true },
    })) throw new AppError('Ya hay inscripciones. Duplicá el formulario para modificarlo.', 409)
    return tx.formulario.update({ where: { id }, data })
  })
}
