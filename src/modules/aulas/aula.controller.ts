import { cierreManual } from '../cierres/cierres.service'
import { Request, Response } from 'express'
import { aulaService } from './aula.service'
import { aulaSchema } from './aula.schema'
import { sendSuccess, sendError } from '../../shared/http/response'

export const aulaController = {
  async createMonthlySnapshot(req: Request, res: Response) {
    const input = aulaSchema.parseSnapshotParams(req.params, req.body ?? {})
    const [snapshot] = await cierreManual(null, { ...input, usuarioId: req.user!.id })
    return sendSuccess(res, 'Corte generado correctamente', snapshot, null, 201)
  },

  async createMonthlySnapshotsForCohorte(req: Request, res: Response) {
    const { cohorteId, ...input } = aulaSchema.parseSnapshotByCohorte(req.body ?? {})
    const snapshots = await cierreManual(cohorteId, { ...input, usuarioId: req.user!.id })
    return sendSuccess(res, 'Cortes generados correctamente', snapshots, { total: snapshots.length }, 201)
  },

  async getMonthlySnapshotsByAula(req: Request, res: Response) {
    const aulaId = aulaSchema.parseRouteId(req.params as Record<string, unknown>, 'aulaId')
    const snapshots = await aulaService.getMonthlySnapshotsByAula(aulaId)
    return sendSuccess(res, 'Snapshots mensuales obtenidos correctamente', snapshots, {
      total: snapshots.length,
    })
  },

  async getMonthlySnapshotSeriesByCohorte(req: Request, res: Response) {
    const { userId, rol } = aulaSchema.parseListQuery({}, req.user)
    const cohorteId = aulaSchema.parseRouteId({ cohorteId: req.query.cohorteId }, 'cohorteId')
    const serie = await aulaService.getMonthlySnapshotsSeriesByCohorte(userId, rol, cohorteId)
    return sendSuccess(res, 'Serie mensual obtenida correctamente', serie)
  },

  async getAll(req: Request, res: Response) {
    const { userId, rol, estado, postituloId } = aulaSchema.parseListQuery(
      req.query as Record<string, unknown>,
      req.user,
    )
    const aulas = await aulaService.getAllForUser(userId, rol, estado as any, postituloId)
    return sendSuccess(res, 'Aulas obtenidas correctamente', aulas, { total: aulas.length })
  },

  async getById(req: Request, res: Response) {
    const id = aulaSchema.parseRouteId(req.params as Record<string, unknown>)
    const aula = await aulaService.getById(id)

    if (!aula) return sendError(res, 'Aula no encontrada', 404)

    return sendSuccess(res, 'Aula obtenida correctamente', {
      ...aula,
      puedeRevisarDocumentos: !!res.locals.canReadDocuments,
    })
  },

  async create(req: Request, res: Response) {
    const aula = await aulaService.createForUser(
      aulaSchema.parseCreate((req.body || {}) as Record<string, unknown>, req.user),
    )

    return sendSuccess(res, 'Aula creada correctamente', aula, null, 201)
  },

  async createMany(req: Request, res: Response) {
    const created = await aulaService.createManyForAdmin(
      aulaSchema.parseCreateMany((req.body || {}) as Record<string, unknown>, req.user),
    )

    return sendSuccess(res, `Se crearon ${created.length} aulas correctamente`, created)
  },

  async update(req: Request, res: Response) {
    const id = aulaSchema.parseRouteId(req.params as Record<string, unknown>)
    const data = req.body
    const aula = await aulaService.update(id, data)
    return sendSuccess(res, 'Aula actualizada correctamente', aula)
  },

  async remove(req: Request, res: Response) {
    const id = aulaSchema.parseRouteId(req.params as Record<string, unknown>)
    await aulaService.remove(id)
    return sendSuccess(res, 'Aula eliminada correctamente')
  },
}
