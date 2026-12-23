import { BadRequestError, NotFoundError } from '../../errors/app-error'
import { institutoRepository } from './instituto.repository'
import {
  InstitutoDetail,
  InstitutoListItem,
  InstitutoPayload,
  InstitutoWithRelations,
} from './instituto.types'

const parseInstitutoId = (id: number) => {
  if (!Number.isInteger(id) || id <= 0) {
    throw new BadRequestError('ID de instituto invalido')
  }
}

const parseDistritoId = (value: unknown) => {
  const distritoId = Number(value)
  if (!Number.isInteger(distritoId) || distritoId <= 0) {
    throw new BadRequestError('El campo distritoId es obligatorio y debe ser un entero positivo')
  }
  return distritoId
}

const ensureDistritoExists = async (distritoId: number) => {
  const exists = await institutoRepository.countByDistritoId(distritoId)
  if (!exists) {
    throw new NotFoundError('Distrito no encontrado')
  }
}

import { listaIds } from './vinculos'

const mapInstitutoListItem = (instituto: InstitutoWithRelations, admin=false): InstitutoListItem => ({
  id: instituto.id,
  ...(admin && {referentes:[...new Map([...instituto.usuarios,...instituto.referentesAdicionales].map(u=>[u.id,u])).values()]
    .sort((a,b)=>a.apellido.localeCompare(b.apellido,'es'))}),
  nombre: instituto.nombre,
  distritoNombre: instituto.distrito?.nombre || null,
  regionId: instituto.distrito?.region?.id || null,
})

const mapInstitutoDetail = (instituto: InstitutoWithRelations, admin=false): InstitutoDetail => ({
  ...mapInstitutoListItem(instituto,admin),
  distritoId: instituto.distritoId,
  regionNombre: instituto.distrito?.region ? `Region ${instituto.distrito.region.id}` : null,
})

export const institutoService = {
  async getAll(admin=false) {
    const institutos = await institutoRepository.findMany()
    return institutos.map(i=>mapInstitutoListItem(i,admin))
  },

  async getById(id: number,admin=false) {
    parseInstitutoId(id)

    const instituto = await institutoRepository.findById(id)
    if (!instituto) return null

    return mapInstitutoDetail(instituto,admin)
  },

  async create(payload: InstitutoPayload) {
    if (!payload.nombre || typeof payload.nombre !== 'string' || payload.nombre.trim() === '') {
      throw new BadRequestError('El campo nombre es obligatorio')
    }

    const distritoId = parseDistritoId(payload.distritoId)
    await ensureDistritoExists(distritoId)

    return mapInstitutoDetail(await institutoRepository.guardar(null,{
      nombre: payload.nombre.trim(),
      distrito: { connect: { id: distritoId } },
    },listaIds(payload.agregarReferentes ?? []),[]),true)
  },

  async update(id: number, payload: InstitutoPayload) {
    parseInstitutoId(id)

    if (!payload || Object.keys(payload).length === 0) {
      throw new BadRequestError('No se proporcionaron campos para actualizar')
    }

    const instituto = await institutoRepository.findById(id)
    if (!instituto) {
      throw new NotFoundError('Instituto no encontrado')
    }

    const data: { nombre?: string; distrito?: { connect: { id: number } } } = {}

    if (Object.prototype.hasOwnProperty.call(payload, 'nombre')) {
      if (typeof payload.nombre !== 'string' || payload.nombre.trim() === '') {
        throw new BadRequestError('El campo nombre no puede estar vacio')
      }
      data.nombre = payload.nombre.trim()
    }

    if (Object.prototype.hasOwnProperty.call(payload, 'distritoId')) {
      const distritoId = parseDistritoId(payload.distritoId)
      await ensureDistritoExists(distritoId)
      data.distrito = { connect: { id: distritoId } }
    }

    const agregar = listaIds(payload.agregarReferentes ?? [])
    const quitar = listaIds(payload.quitarReferentes ?? [])
    if(agregar.some(i=>quitar.includes(i))) throw new BadRequestError('Asignaciones incompatibles')
    return mapInstitutoDetail(await institutoRepository.guardar(id,data,agregar,quitar),true)
  },

  async remove(id: number) {
    parseInstitutoId(id)

    const instituto = await institutoRepository.findById(id)
    if (!instituto) {
      throw new NotFoundError('Instituto no encontrado')
    }

    return institutoRepository.delete(id)
  },
}
