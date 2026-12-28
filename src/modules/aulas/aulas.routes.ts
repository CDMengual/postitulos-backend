import { Router } from 'express'
import { aulaController } from './aula.controller'
import { cursanteController } from '../cursantes'
import { uploadMemory } from '../../middlewares/uploadMiddleware'
import { authMiddleware } from '../../middlewares/authMiddleware'
import { canAccess } from '../../middlewares/accessControl'
import { requireRoles } from '../../middlewares/roleMiddleware'

const router = Router()
router.use(authMiddleware)
const admin = requireRoles('ADMIN')
const gestionarMatricula = [requireRoles('ADMIN', 'REFERENTE'), canAccess('aula')]

router.get('/', aulaController.getAll)
router.get('/snapshots-mensuales', aulaController.getMonthlySnapshotSeriesByCohorte)
router.post('/snapshots-mensuales', admin, aulaController.createMonthlySnapshotsForCohorte)
router.get('/:id', canAccess('aula'), aulaController.getById)
router.post('/', admin, aulaController.create)
router.post('/massive', admin, aulaController.createMany)
router.patch('/:id', admin, aulaController.update)
router.delete('/:id', admin, aulaController.remove)
router.get('/:aulaId/snapshots-mensuales', canAccess('aula'), aulaController.getMonthlySnapshotsByAula)
router.post('/:aulaId/snapshots-mensuales', admin, aulaController.createMonthlySnapshot)

router.post('/:aulaId/cursantes', admin, cursanteController.create)
router.post(
  '/:aulaId/cursantes/import',
  admin,
  uploadMemory.single('file'),
  cursanteController.importFromFile,
)
router.delete('/:aulaId/cursantes/:cursanteId', gestionarMatricula, cursanteController.removeCursanteFromAula)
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
router.patch('/:aulaId/cursantes/:cursanteId/estado', canAccess('aula'), cursanteController.updateEstado)
router.patch('/:aulaId/cursantes/:cursanteId/documentacion', requireRoles('ADMIN', 'REFERENTE'), canAccess('aula'), cursanteController.updateDocumentacion)

export default router
