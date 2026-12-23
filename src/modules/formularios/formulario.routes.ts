import { Router } from 'express'
import { formularioController } from './formulario.controller'
import { authMiddleware } from '../../middlewares/authMiddleware'
import { requireRoles } from '../../middlewares/roleMiddleware'
import { sendSuccess } from '../../shared/http/response'
import { formularioSchema } from './formulario.schema'
import { escribirFormulario } from './editor'
import { BASE_CAMPOS_COMUNES } from './base'

const router = Router()
router.use(authMiddleware)

router.get('/', formularioController.getAll)
router.get('/base', requireRoles('ADMIN'), (_req, res) =>
  sendSuccess(res, 'Campos comunes', BASE_CAMPOS_COMUNES))
router.get('/:id', formularioController.getById)
router.post('/', requireRoles('ADMIN'), async (req, res) => {
  const created = await escribirFormulario(null, req.body ?? {})
  return sendSuccess(res, 'Formulario creado', created, null, 201)
})
router.patch('/:id', requireRoles('ADMIN'), async (req, res) => {
  const updated = await escribirFormulario(formularioSchema.parseId(req.params), req.body ?? {})
  return sendSuccess(res, 'Formulario actualizado', updated)
})
router.delete('/:id', requireRoles('ADMIN'), async (req, res) => {
  const { id } = await escribirFormulario(formularioSchema.parseId(req.params))
  return sendSuccess(res, 'Formulario eliminado', { id })
})

export default router
