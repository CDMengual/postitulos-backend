import { serieMensual } from '../cierres/calendario'
import { ocupacionSelect } from '../cohortes/disponibilidad'
import prisma from '../../infrastructure/database/prisma'

import { alcanceAulas } from '../aulas/alcance'

export const dashboardRepository = {
  async findUserAulas(userId: number, rol: string) {
    return prisma.aula.findMany({
      where: await alcanceAulas(userId, rol),
      select: {
        id: true,
        cohorteId: true,
        institutoId: true,
      },
    })
  },

  findCohortesByScope(cohorteIds?: number[], aulaIds?: number[]) {
    return prisma.cohorte.findMany({
      where: cohorteIds ? { id: { in: cohorteIds } } : undefined,
      select: {
        id: true,
        anio: true,
        estado: true,
        inscripcionPausada: true, formularioId: true,
        fechaInicioInscripcion: true, fechaFinInscripcion: true,
        cupos: true, cuposListaEspera: true, inscriptos: ocupacionSelect,
        postitulo: {
          select: {
            id: true,
            nombre: true,
            codigo: true,
          },
        },
        aulas: {
          where: aulaIds ? { id: { in: aulaIds } } : undefined,
          select: { id: true, instituto: { select: { id: true, nombre: true } } },
        },
      },
      orderBy: [{ anio: 'desc' }, { id: 'desc' }],
    })
  },

  findCursantesEnAulaByScope(args: { mode: 'global' | 'user'; cohorteIds: number[]; aulaIds: number[] }) {
    return prisma.cursanteAula.findMany({
      where:
        args.mode === 'global'
          ? {
              aula: {
                cohorteId: { in: args.cohorteIds },
              },
            }
          : {
              aulaId: { in: args.aulaIds },
            },
      select: {
        aulaId: true,
        cursanteId: true,
        estado: true,
        aula: {
          select: {
            cohorteId: true,
          },
        },
      },
    })
  },

  findInscriptosByScope(args: {
    mode: 'global' | 'user'
    cohorteIds: number[]
    institutoIds: number[]
  }) {
    return prisma.inscripto.findMany({
      where:
        args.mode === 'global'
          ? {
              cohorteId: { in: args.cohorteIds },
            }
          : {
              cohorteId: { in: args.cohorteIds },
              institutoId: { in: args.institutoIds },
            },
      select: {
        cohorteId: true,
        instituto: { select: { id: true, nombre: true } },
      },
    })
  },

  findSnapshotsByScope(args: { mode: 'global' | 'user'; aulaIds: number[] }) {
    return prisma.aulaSnapshotMensual.findMany({
      where:
        args.mode === 'global'
          ? undefined
          : {
              aulaId: { in: args.aulaIds },
            },
      select: {
        tipo: true, aulaId: true,
        anio: true,
        mes: true,
        fechaCorte: true,
        totalInicial: true,
        activos: true,
        adeuda: true,
        baja: true,
        finalizado: true,
        totalFoto: true,
        aula: {
          select: {
            cohorte: {
              select: {
                anio: true,
                postitulo: {
                  select: {
                    id: true,
                    nombre: true,
                    codigo: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: [{ anio: 'asc' }, { mes: 'asc' }, { aulaId: 'asc' }],
    }).then(serieMensual)
  },
}
