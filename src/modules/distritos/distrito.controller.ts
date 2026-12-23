import { Request, Response } from 'express'
import { distritoService } from './distrito.service'
import { sendSuccess } from '../../shared/http/response'

export const distritoController = {
  async getAll(_req: Request, res: Response) {
    const distritos = await distritoService.getAll()
    return sendSuccess(res, 'Distritos obtenidos correctamente', distritos, {
      total: distritos.length,
    })
  },
}
