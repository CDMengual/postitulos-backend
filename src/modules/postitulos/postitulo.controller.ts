import { Request, Response } from 'express'
import { postituloService } from './postitulo.service'
import { sendError, sendSuccess } from '../../shared/http/response'
import { postituloSchema } from './postitulo.schema'

export const postituloController = {
  async getAll(_req: Request, res: Response) {
    const postitulos = await postituloService.getAll()
    return sendSuccess(res, 'Postitulos obtenidos correctamente', postitulos, {
      total: postitulos.length,
    })
  },

  async getById(req: Request, res: Response) {
    const id = postituloSchema.parseId(req.params as Record<string, unknown>)
    const postitulo = await postituloService.getById(id)

    if (!postitulo) {
      return sendError(res, 'Postitulo no encontrado', 404)
    }

    return sendSuccess(res, 'Postitulo obtenido correctamente', postitulo)
  },

  async create(req: Request, res: Response) {
    const payload = postituloSchema.parseCreate((req.body || {}) as Record<string, unknown>)
    const postitulo = await postituloService.create(payload)
    return sendSuccess(res, 'Postitulo creado correctamente', postitulo, null, 201)
  },

  async update(req: Request, res: Response) {
    const { id, payload } = postituloSchema.parseUpdate(
      req.params as Record<string, unknown>,
      (req.body || {}) as Record<string, unknown>,
    )
    const postitulo = await postituloService.update(id, payload)
    return sendSuccess(res, 'Postitulo actualizado correctamente', postitulo)
  },

  async remove(req: Request, res: Response) {
    const id = postituloSchema.parseId(req.params as Record<string, unknown>)
    await postituloService.remove(id)
    return sendSuccess(res, 'Postitulo eliminado correctamente')
  },
}
