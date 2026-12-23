import bcrypt from 'bcrypt'
import { Prisma, Rol } from '@prisma/client'
import prisma from '../../prisma/client'
import { BadRequestError, NotFoundError } from '../../errors/app-error'
import { userRepository, userSelect } from './user.repository'

async function changeAccount(id: number, actorId: number, data: Prisma.UserUncheckedUpdateInput | null) {
  return prisma.$transaction(async tx => {
    const current = await tx.user.findUnique({ where: { id }, select: { activo: true, rol: true, email: true } })
    if (!current) throw new NotFoundError('Usuario no encontrado')
    const roleChanged = data?.rol !== undefined && data.rol !== current.rol
    if (!data || data.activo === false || roleChanged) {
      if (id === actorId) throw new BadRequestError('No podés eliminar, desactivar o cambiar el rol de tu propia cuenta')
      if (current.activo && current.rol === 'ADMIN') {
        const admins = await tx.user.count({ where: { activo: true, rol: 'ADMIN' } })
        if (admins <= 1) throw new BadRequestError('Debe quedar al menos un administrador activo')
      }
    }
    if (!data) return tx.user.delete({ where: { id }, select: userSelect })
    if (roleChanged && data.rol !== 'REFERENTE') data.institutosAdicionales = {set:[]}
    const invalidate = roleChanged || data.institutosAdicionales !== undefined || data.password !== undefined || data.activo !== undefined ||
      (data.email !== undefined && data.email !== current.email)
    return tx.user.update({
      where: { id },
      data: invalidate ? { ...data, sessionVersion: { increment: 1 } } : data,
      select: userSelect,
    })
  }, { isolationLevel: 'Serializable' })
}

export const userService = {
  async getAll(rol?: Rol) {
    return userRepository.findMany(rol)
  },

  async getById(id: number) {
    return userRepository.findById(id)
  },

  async create(data: Record<string, unknown>) {
    const { password, ...rest } = data

    if (!password || typeof password !== 'string' || password.trim() === '') {
      throw new BadRequestError('Password is required')
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    return userRepository.create({
      ...rest,
      password: hashedPassword,
    })
  },

  async update(id: number, data: Record<string, unknown>, actorId: number) {
    if (!data || Object.keys(data).length === 0) {
      throw new BadRequestError('No fields provided to update')
    }

    if (typeof data.password === 'string') {
      if (data.password.length < 8) throw new BadRequestError('La contraseña debe tener al menos 8 caracteres')
      data = { ...data, password: await bcrypt.hash(data.password, 10) }
    }
    return changeAccount(id, actorId, data)
  },

  async setActive(id: number, activo: unknown, actorId: number) {
    if (typeof activo !== 'boolean') throw new BadRequestError('Estado de cuenta inválido')
    return changeAccount(id, actorId, { activo })
  },

  revoke(id: number) {
    return prisma.user.update({
      where: { id }, data: { sessionVersion: { increment: 1 } }, select: userSelect,
    })
  },

  remove(id: number, actorId: number) {
    return changeAccount(id, actorId, null)
  },
}
