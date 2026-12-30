import { randomUUID } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { ErrorRequestHandler, RequestHandler } from 'express'
import { AppError, NotFoundError } from '../errors/app-error'
import { sendError } from '../shared/http/response'

export const notFoundMiddleware: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Ruta no encontrada: ${req.method} ${req.originalUrl}`))
}

export const errorMiddleware: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err)
  if (err instanceof AppError && err.statusCode >= 400 && err.statusCode < 500) {
    return sendError(res, err.message, err.statusCode, err.details)
  }
  if (err?.type === 'entity.parse.failed') return sendError(res, 'JSON inválido', 400)
  if (err?.type === 'entity.too.large') return sendError(res, 'Solicitud demasiado grande', 413)
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') return sendError(res, 'Registro no encontrado', 404)
    if (err.code === 'P2002') return sendError(res, 'Ya existe un registro con esos datos', 409)
    if (err.code === 'P2003') return sendError(res, 'La operación entra en conflicto con registros relacionados', 409)
  }

  const requestId = randomUUID()
  const code = err?.errorCode ?? err?.code
  console.error('Error de solicitud', {
    requestId,
    method: req.method,
    route: req.route?.path,
    code: typeof code === 'string' && /^P\d{4}$/.test(code) ? code : 'INTERNAL',
  })
  if (code === 'P2028' && /expired transaction|timeout/i.test(String(err.meta?.error))) {
    return sendError(res, 'La operación superó el tiempo de espera. Revisá los datos antes de volver a intentar.', 503, { requestId })
  }
  if (code === 'P1001') {
    return sendError(res, 'No se pudo conectar a la base de datos. Volvé a intentar en unos segundos.', 503, { requestId })
  }
  return sendError(res, 'Error interno del servidor', 500, { requestId })
}
