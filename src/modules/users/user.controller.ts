import { Request, Response } from 'express'
import { userService } from './user.service'
import { sendSuccess, sendError } from '../../shared/http/response'
import { userSchema } from './user.schema'

export const userController = {
  async getAll(req: Request, res: Response) {
    const query = userSchema.parseListQuery(req.query as Record<string, unknown>)
    const users = await userService.getAll(query.rol)

    return sendSuccess(res, 'Usuarios obtenidos correctamente', users, {
      total: users.length,
    })
  },

  async getById(req: Request, res: Response) {
    const id = userSchema.parseId(req.params as Record<string, unknown>)
    const user = await userService.getById(id)
    if (!user) return sendError(res, 'Usuario no encontrado', 404)
    return sendSuccess(res, 'Usuario obtenido correctamente', user)
  },

  async create(req: Request, res: Response) {
    const payload = userSchema.parseCreate((req.body || {}) as Record<string, unknown>)
    const newUser = await userService.create(payload)
    return sendSuccess(res, 'Usuario creado correctamente', newUser, null, 201)
  },

  async update(req: Request, res: Response) {
    const { id, payload } = userSchema.parseUpdate(
      req.params as Record<string, unknown>,
      (req.body || {}) as Record<string, unknown>,
    )
    const updatedUser = await userService.update(id, payload, req.user!.id)
    return sendSuccess(res, 'Usuario actualizado correctamente', updatedUser)
  },

  async setActive(req: Request, res: Response) {
    const id = userSchema.parseId(req.params)
    const user = await userService.setActive(id, req.body?.activo, req.user!.id)
    return sendSuccess(res, 'Estado de cuenta actualizado', user)
  },

  async revoke(req: Request, res: Response) {
    const user = await userService.revoke(userSchema.parseId(req.params))
    return sendSuccess(res, 'Sesiones cerradas', user)
  },

  async remove(req: Request, res: Response) {
    const id = userSchema.parseId(req.params as Record<string, unknown>)
    await userService.remove(id, req.user!.id)
    return sendSuccess(res, 'Usuario eliminado correctamente')
  },
}
