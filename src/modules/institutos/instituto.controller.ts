import { Request, Response } from 'express'
import { institutoService } from './instituto.service'
import { sendError, sendSuccess } from '../../shared/http/response'
import { institutoSchema } from './instituto.schema'

export const institutoController = {
  async getAll(req: Request, res: Response) {
    const institutos = await institutoService.getAll(req.user?.rol === 'ADMIN')
    return sendSuccess(res, 'Institutos obtenidos correctamente', institutos, {
      total: institutos.length,
    })
  },

  async getById(req: Request, res: Response) {
    const id = institutoSchema.parseId(req.params as Record<string, unknown>)
    const instituto = await institutoService.getById(id,req.user?.rol === 'ADMIN')

    if (!instituto) {
      return sendError(res, 'Instituto no encontrado', 404)
    }

    return sendSuccess(res, 'Instituto obtenido correctamente', instituto)
  },

  async create(req: Request, res: Response) {
    const payload = institutoSchema.parseCreate((req.body || {}) as Record<string, unknown>)
    const instituto = await institutoService.create(payload)
    return sendSuccess(res, 'Instituto creado correctamente', instituto, null, 201)
  },

  async update(req: Request, res: Response) {
    const { id, payload } = institutoSchema.parseUpdate(
      req.params as Record<string, unknown>,
      (req.body || {}) as Record<string, unknown>,
    )
    const instituto = await institutoService.update(id, payload)
    return sendSuccess(res, 'Instituto actualizado correctamente', instituto)
  },

  async remove(req: Request, res: Response) {
    const id = institutoSchema.parseId(req.params as Record<string, unknown>)
    await institutoService.remove(id)
    return sendSuccess(res, 'Instituto eliminado correctamente')
  },
}
