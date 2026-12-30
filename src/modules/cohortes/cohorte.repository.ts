import { capturar } from '../cierres/cierres.service'
import { ocupacionSelect } from '../cohortes/disponibilidad'
import { Prisma } from '@prisma/client'
import { AppError } from '../../errors/app-error'
import prisma from '../../infrastructure/database/prisma'

export const cohorteSelect = {
  id: true,
  anio: true,
  nombre: true,
  fechaInicio: true,
  fechaFin: true,
  estado: true,
  inscripcionPausada: true,
  inscriptos: ocupacionSelect,
  fechaInicioInscripcion: true,
  fechaFinInscripcion: true,
  postituloId: true,
  formularioId: true,
  cantidadAulas: true,
  cupos: true,
  cuposListaEspera: true,
  cuposTotales: true,
  createdAt: true,
  updatedAt: true,
  postitulo: {
    select: { id: true, nombre: true, codigo: true },
  },
  formulario: {
    select: { id: true, nombre: true },
  },
  cohorteInstitutos: {
    select: {
      instituto: {
        select: { id: true, nombre: true, distritoId: true },
      },
    },
  },
  aulas: {
    select: {
      _count: { select: { cursantes: true } },
    },
  },
} satisfies Prisma.CohorteSelect

export const cohorteInclude = {
  inscriptos: ocupacionSelect,
  postitulo: { select: { id: true, nombre: true, codigo: true } },
  formulario: { select: { id: true, nombre: true } },
  cohorteInstitutos: {
    select: {
      instituto: { select: { id: true, nombre: true, distritoId: true } },
    },
  },
  aulas: {
    select: {
      _count: { select: { cursantes: true } },
    },
  },
} satisfies Prisma.CohorteInclude

export const cohorteRepository = {
  findMany(where?: Prisma.CohorteWhereInput) {
    return prisma.cohorte.findMany({
      where,
      select: cohorteSelect,
      orderBy: { anio: 'desc' },
    })
  },

  findById(id: number) {
    return prisma.cohorte.findUnique({
      where: { id },
      select: cohorteSelect,
    })
  },

  findByIdWithPostitulo(id: number) {
    return prisma.cohorte.findUnique({
      where: { id },
      include: { postitulo: true },
    })
  },

  countInstitutosByIds(institutoIds: number[]) {
    return prisma.instituto.count({
      where: { id: { in: institutoIds } },
    })
  },

  findPostituloById(id: number) {
    return prisma.postitulo.findUnique({
      where: { id },
      select: { id: true, codigo: true },
    })
  },

  create(data: Prisma.CohorteCreateInput) {
    return prisma.cohorte.create({
      data,
      include: cohorteInclude,
    })
  },

  update(id: number, data: Prisma.CohorteUpdateInput) {
    return prisma.$transaction(async tx => {
      if (data.formulario) {
        const [actual] = await tx.$queryRaw<{ formularioId: number | null }[]>`
          SELECT "formularioId" FROM "Cohorte" WHERE id = ${id} FOR UPDATE`
        if (actual && actual.formularioId !== null && actual.formularioId !== data.formulario.connect?.id &&
            await tx.inscripto.findFirst({ where: { cohorteId: id }, select: { id: true } })) {
          throw new AppError('No se puede sustituir el formulario de una cohorte con inscripciones', 409)
        }
      }
      return tx.cohorte.update({ where: { id }, data, include: cohorteInclude })
    }, { timeout: 20000 })
  },

  updateEstado(id: number, estado: string) {
    return prisma.$transaction(async tx => {
      const cohorte = await tx.cohorte.update({
        where: { id },
        data: { estado: estado as any },
        select: { id: true, nombre: true, estado: true },
      })
      if (estado === 'FINALIZADA') await capturar(tx, id, undefined, true)
      return cohorte
    }, { timeout: 60000 })
  },

  delete(id: number) {
    return prisma.$transaction(async tx => {
      await tx.aula.deleteMany({ where: { cohorteId: id } })
      return tx.cohorte.delete({ where: { id } })
    })
  },
}
