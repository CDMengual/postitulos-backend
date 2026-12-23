import { Router } from 'express'
import { aulaController } from './aula.controller'
import { cursanteController } from '../cursantes'
import { uploadMemory } from '../../middlewares/uploadMiddleware'
import { authMiddleware } from '../../middlewares/authMiddleware'
import { canAccess } from '../../middlewares/accessControl'
import { requireRoles } from '../../middlewares/roleMiddleware'

const router = Router()
router.use(authMiddleware)

router.get('/', aulaController.getAll)
router.get('/snapshots-mensuales', aulaController.getMonthlySnapshotSeriesByCohorte)
router.post('/snapshots-mensuales', aulaController.createMonthlySnapshotsForCohorte)
router.get('/:id', canAccess('aula'), aulaController.getById)
router.post('/', aulaController.create)
router.post('/massive', aulaController.createMany)
router.patch('/:id', canAccess('aula'), aulaController.update)
router.delete('/:id', canAccess('aula'), aulaController.remove)
router.get('/:aulaId/snapshots-mensuales', canAccess('aula'), aulaController.getMonthlySnapshotsByAula)
router.post('/:aulaId/snapshots-mensuales', canAccess('aula'), aulaController.createMonthlySnapshot)

router.post('/:aulaId/cursantes', cursanteController.create)
router.post(
  '/:aulaId/cursantes/import',
  uploadMemory.single('file'),
  cursanteController.importFromFile,
)
router.delete('/:aulaId/cursantes/:cursanteId', cursanteController.removeCursanteFromAula)
router.get(
  '/:aulaId/cursantes/:cursanteId',
  canAccess('aula'),
  cursanteController.getDetalleEnAula,
)
router.get(
  '/:aulaId/cursantes/:cursanteId/documentos/:tipo/url',
  requireRoles('ADMIN', 'REFERENTE'),
  canAccess('aula'),
  cursanteController.getDocumentoUrlEnAula,
)
router.patch(
  '/:aulaId/cursantes/:cursanteId',
  canAccess('aula'),
  cursanteController.updateObservacionesEnAula,
)
router.patch('/:aulaId/cursantes/:cursanteId/estado', cursanteController.updateEstado)
router.patch('/:aulaId/cursantes/:cursanteId/documentacion', requireRoles('ADMIN', 'REFERENTE'), canAccess('aula'), cursanteController.updateDocumentacion)

export default router
