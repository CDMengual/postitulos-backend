import { Router } from 'express'
import { institutoController } from './instituto.controller'
import { authMiddleware } from '../../middlewares/authMiddleware'
import { requireRoles } from '../../middlewares/roleMiddleware'
import { institutoRepository } from './instituto.repository'
import { sendSuccess } from '../../shared/http/response'

const router = Router()

router.use(authMiddleware)

router.get('/', institutoController.getAll)
router.get('/referentes',requireRoles('ADMIN'),async (_req,res)=>
  sendSuccess(res,'Referentes activos',await institutoRepository.disponibles()))
router.get('/:id', institutoController.getById)
router.post('/', requireRoles('ADMIN'), institutoController.create)
router.patch('/:id', requireRoles('ADMIN'), institutoController.update)
router.delete('/:id', requireRoles('ADMIN'), institutoController.remove)

export default router
