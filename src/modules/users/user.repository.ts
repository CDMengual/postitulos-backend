import { Rol } from '@prisma/client'
import prisma from '../../infrastructure/database/prisma'

export const userSelect = {
  institutosAdicionales: {select:{id:true,nombre:true,distrito:{select:{id:true,nombre:true,region:{select:{id:true}}}}}},
  activo: true,
  ultimoAcceso: true,
  id: true,
  nombre: true,
  apellido: true,
  dni: true,
  email: true,
  celular: true,
  rol: true,
  institutoId: true,
  createdAt: true,
  updatedAt: true,
  instituto: {
    select: {
      id: true,
      nombre: true,
      distrito: {
        select: {
          id: true,
          nombre: true,
          region: { select: { id: true } },
        },
      },
    },
  },
}

export const userRepository = {
  findMany(rol?: Rol) {
    return prisma.user.findMany({
      where: rol ? { rol } : undefined,
      select: userSelect,
      orderBy: [
        { rol: 'desc' },
        {
          instituto: {
            distrito: {
              regionId: 'asc',
            },
          },
        },
        { apellido: 'asc' },
        { nombre: 'asc' },
      ],
    })
  },

  findById(id: number) {
    return prisma.user.findUnique({
      where: { id },
      select: userSelect,
    })
  },

  create(data: Record<string, unknown>) {
    return prisma.user.create({
      data: data as any,
      select: userSelect,
    })
  },

  findSession(id: number, jti: string) {
    return prisma.user.findUnique({
      where: { id, sesionesRevocadas: { none: { jti } } },
      select: { id: true, rol: true, email: true, activo: true, sessionVersion: true },
    })
  },

  recordLogin(id: number, sessionVersion: number, ultimoAcceso: Date) {
    return prisma.user.updateMany({
      where: { id, activo: true, sessionVersion },
      data: { ultimoAcceso },
    })
  },

  findAuthByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      include:{instituto:true,institutosAdicionales:true},
    })
  },

  findPasswordById(id: number) {
    return prisma.user.findUnique({
      where: { id },
      select: { id: true, password: true, sessionVersion: true },
    })
  },

  updatePassword(id: number, password: string, sessionVersion: number) {
    return prisma.user.updateMany({
      where: { id, activo: true, sessionVersion },
      data: { password, sessionVersion: { increment: 1 } },
    })
  },

  findCurrentUserById(id: number) {
    return prisma.user.findUnique({
      where: { id },
      include: {
        institutosAdicionales: userSelect.institutosAdicionales,
        instituto: {
          include: {
            distrito: { include: { region: true } },
          },
        },
      },
    })
  },
}
