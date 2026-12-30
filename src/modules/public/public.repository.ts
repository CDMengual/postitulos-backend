import { Prisma } from '@prisma/client'
import prisma from '../../infrastructure/database/prisma'
import { getSupabaseBucket } from '../../lib/supabase'

export type PublicDbClient = {
  cohorte: typeof prisma.cohorte
  inscripto: typeof prisma.inscripto
}

const publicPostituloSelect = {
  id: true,
  nombre: true,
  codigo: true,
  descripcion: true,
  modalidad: true,
  cargaHoraria: true,
  requisitos: true,
  destinatarios: true,
  planEstudios: true,
  programa: true,
  resolucion: true,
  resolucionNumero: true,
  resolucionPuntaje: true,
  resolucionPuntajeNumero: true,
  dictamen: true,
  dictamenNumero: true,
  tipos: { select: { id: true, tipo: true, titulo: true } },
} satisfies Prisma.PostituloSelect

export const publicRepository = {
  async attachmentsPresent(paths: string[], tx: Prisma.TransactionClient) {
    if (!paths.length) return true
    // La limpieza toma el mismo bloqueo de cohorte antes de eliminar un objeto.
    const rows = await tx.$queryRaw<{ name: string }[]>`
      SELECT name FROM storage.objects
      WHERE bucket_id = ${getSupabaseBucket()} AND name IN (${Prisma.join(paths)})
    `
    return paths.every(path => rows.some(row => row.name === path))
  },

  findCohortesEnInscripcion() {
    return prisma.cohorte.findMany({
      where: { estado: 'ACTIVA' },
      select: {
        id: true,
        estado: true, inscripcionPausada: true, formularioId: true,
        nombre: true,
        anio: true,
        fechaInicioInscripcion: true,
        fechaFinInscripcion: true,
        cupos: true,
        cuposListaEspera: true,
        cuposTotales: true,
        inscriptos: {
          select: { estado: true },
          where: { estado: { not: 'RECHAZADA' } },
        },
        postitulo: { select: publicPostituloSelect },
        formulario: {
          select: { id: true, nombre: true, campos: true },
        },
      },
      orderBy: { anio: 'desc' },
    })
  },

  findCohortePublic(id: number) {
    return prisma.cohorte.findUnique({
      where: { id, estado: 'ACTIVA' },
      select: {
        id: true,
        nombre: true,
        anio: true,
        fechaInicioInscripcion: true,
        fechaFinInscripcion: true,
        postitulo: { select: publicPostituloSelect },
        formulario: {
          select: { id: true, nombre: true, campos: true },
        },
      },
    })
  },

  findCohorteDisponibleParaInscripcion(cohorteId: number, db: PublicDbClient = prisma) {
    return db.cohorte.findUnique({
      where: { id: cohorteId },
      select: {
        id: true,
        estado: true, inscripcionPausada: true, formularioId: true,
        fechaInicioInscripcion: true,
        fechaFinInscripcion: true,
        cupos: true,
        cuposListaEspera: true,
      },
    })
  },

  async countInscriptosDisponibles(cohorteId: number, db: PublicDbClient = prisma) {
    const counts = await db.inscripto.groupBy({
      by: ['estado'],
      _count: true,
      where: {
        cohorteId,
        estado: { not: 'RECHAZADA' },
      },
    })
    return {
      inscriptosTotales: counts.reduce((total, item) => total + item._count, 0),
      enEspera: counts.find(item => item.estado === 'LISTA_ESPERA')?._count ?? 0,
    }
  },

  findInscripcionByCohorteYDni(cohorteId: number, dni: string, db: PublicDbClient = prisma) {
    return db.inscripto.findUnique({
      where: { cohorteId_dni: { cohorteId, dni } },
      select: { id: true },
    })
  },

  findCohorteMetaForInscripcion(cohorteId: number, tx: Prisma.TransactionClient) {
    return tx.cohorte.findUnique({
      where: { id: cohorteId },
      select: {
        formulario: { select: { campos: true } },
        postitulo: {
          select: { codigo: true },
        },
      },
    })
  },

  createInscripto(
    data: {
      cohorteId: number
      nombre: string
      apellido: string
      dni: string
      email?: string | null
      celular?: string | null
      datosFormulario?: any
      dniAdjuntoUrl?: string | null
      tituloAdjuntoUrl?: string | null
      estado: string
      prioridad: number
      observaciones: string | null
    },
    tx: Prisma.TransactionClient,
  ) {
    return tx.inscripto.create({
      data: {
        ...data,
        estado: data.estado as any,
      },
      select: {
        id: true,
        cohorteId: true,
        nombre: true,
        apellido: true,
        dni: true,
        email: true,
        celular: true,
        estado: true,
        createdAt: true,
      },
    })
  },
}
