import { Request, Response } from 'express'
import { sendError, sendSuccess } from '../../shared/http/response'
import { storageService } from '../../shared/storage/storage.service'
import { inscriptoImportService } from './inscripto-import.service'
import { inscriptoService } from './inscripto.service'
import { inscriptoSchema } from './inscripto.schema'
import { permiteInstituto } from '../institutos/vinculos'

export const inscriptoController = {
  async previewImport(req: Request, res: Response) {
    const data = await inscriptoImportService.preview(req.file, req.body?.cohorteId)
    return sendSuccess(res, 'Vista previa de importacion', data)
  },
  async commitImport(req: Request, res: Response) {
    const data = await inscriptoImportService.commit(req.file, req.body?.cohorteId, req.body?.hash, req.user!.id)
    return sendSuccess(res, 'Inscripciones importadas', data)
  },
  async getAll(req: Request, res: Response) {
    const { page, limit, estadoCohorte, cohorteId, institutoId: institutoIdQuery, estado, documentacion, search } =
      inscriptoSchema.parseListQuery(req.query as Record<string, unknown>)
    const institutoId = await inscriptoService.resolveInstitutoFilterForUser(req.user, institutoIdQuery)
    const result = await inscriptoService.list({
      estadoCohorte,
      cohorteId,
      institutoId,
      estado,
      documentacion,
      search,
      page,
      limit,
    })

    return sendSuccess(res, 'Inscriptos obtenidos correctamente', result)
  },

  async getById(req: Request, res: Response) {
    const id = inscriptoSchema.parseId(req.params as Record<string, unknown>)
    const inscripto = await inscriptoService.getById(id)
    const institutoId = await inscriptoService.resolveInstitutoFilterForUser(req.user)
    if (!inscripto || !permiteInstituto(institutoId, inscripto.institutoId)) return sendError(res, 'Inscripto no encontrado', 404)
    res.set('Cache-Control', 'private, no-store')
    return sendSuccess(res, 'Inscripto obtenido correctamente', inscripto)
  },

  async update(req: Request, res: Response) {
    const id = inscriptoSchema.parseId(req.params as Record<string, unknown>)
    const data = inscriptoService.normalizeUpdatePayload(req.body || {})
    const updated = await inscriptoService.update(id, data, await inscriptoService.resolveInstitutoFilterForUser(req.user))
    return sendSuccess(res, 'Inscripcion actualizada correctamente', updated)
  },

  async updateEstado(req: Request, res: Response) {
    const { id, estado } = inscriptoSchema.parseEstadoUpdate(
      req.params as Record<string, unknown>,
      (req.body || {}) as Record<string, unknown>,
    )
    const updated = await inscriptoService.updateEstado(id, estado, await inscriptoService.resolveInstitutoFilterForUser(req.user))
    return sendSuccess(res, 'Estado de inscripcion actualizado correctamente', updated)
  },

  async updateDocumentacion(req: Request, res: Response) {
    const { id, documentacion } = inscriptoSchema.parseDocumentacionUpdate(
      req.params as Record<string, unknown>,
      (req.body || {}) as Record<string, unknown>,
    )
    const updated = await inscriptoService.updateDocumentacion(id, documentacion, await inscriptoService.resolveInstitutoFilterForUser(req.user))
    return sendSuccess(res, 'Documentacion de inscripcion actualizada correctamente', updated)
  },

  async revisarDocumento(req: Request, res: Response) {
    const { id, tipo } = inscriptoSchema.parseDocumentoUrl(req.params, {})
    const institutoId = await inscriptoService.resolveInstitutoFilterForUser(req.user)
    const result = await inscriptoService.revisarDocumento(id, tipo, req.body?.revision, institutoId)
    return sendSuccess(res, 'Revision guardada', result)
  },

  async getDocumentoUrl(req: Request, res: Response) {
    const { id, tipo, expiresIn } = inscriptoSchema.parseDocumentoUrl(
      req.params as Record<string, unknown>,
      req.query as Record<string, unknown>,
    )
    const doc = await inscriptoService.getDocumentoPath(id, tipo)
    const institutoId = await inscriptoService.resolveInstitutoFilterForUser(req.user)
    if (!doc || !permiteInstituto(institutoId, doc.institutoId)) return sendError(res, 'Inscripto no encontrado', 404)
    if (!doc.path) return sendError(res, 'El inscripto no tiene documento cargado', 404)

    const signedResult = await storageService.createSignedReadUrl(doc.path, expiresIn)
    if ('error' in signedResult && signedResult.error) {
      return sendError(res, signedResult.error, signedResult.code ?? 500)
    }

    res.set('Cache-Control', 'private, no-store')
    return sendSuccess(res, 'URL firmada de documento generada', signedResult.data)
  },

  async assignInstituto(req: Request, res: Response) {
    const { id, institutoId } = inscriptoSchema.parseAssignInstituto(
      req.params as Record<string, unknown>,
      (req.body || {}) as Record<string, unknown>,
    )
    const updated = await inscriptoService.assignInstituto(id, institutoId)
    return sendSuccess(res, 'Instituto asignado correctamente al inscripto', updated)
  },

  async assignInstitutosBulk(req: Request, res: Response) {
    const asignaciones = inscriptoService.normalizeBulkAsignaciones(req.body?.asignaciones)
    const updated = await inscriptoService.assignInstitutosBulk(asignaciones)
    return sendSuccess(res, 'Institutos asignados masivamente', { total: updated.length, items: updated })
  },
}
