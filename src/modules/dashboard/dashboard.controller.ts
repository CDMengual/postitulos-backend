import { Request, Response } from 'express'
import { dashboardService } from './dashboard.service'
import { sendError, sendSuccess } from '../../shared/http/response'

export const dashboardController = {
  async getResumen(req: Request, res: Response) {
    const userId = req.user?.id
    const rol = req.user?.rol

    if (!userId || !rol) return sendError(res, 'No autorizado', 401)

    const dashboard = await dashboardService.getResumen(userId, rol)
    return sendSuccess(res, 'Dashboard obtenido correctamente', dashboard)
  },

  async getDesgranamiento(req: Request, res: Response) {
    const userId = req.user?.id
    const rol = req.user?.rol

    if (!userId || !rol) return sendError(res, 'No autorizado', 401)

    const data = await dashboardService.getDesgranamiento(userId, rol)
    return sendSuccess(res, 'Desgranamiento obtenido correctamente', data)
  },
}
