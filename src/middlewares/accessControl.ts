import { Request, Response, NextFunction } from 'express'
import prisma from '../infrastructure/database/prisma'
import { institutosDe, selectVinculos } from '../modules/institutos/vinculos'
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../errors/app-error'

export function canAccess(resource: 'aula') {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user
      if (!user) return next(new UnauthorizedError('No autenticado'))

      switch (resource) {
        case 'aula': {
          const aulaIdRaw = req.params.aulaId ?? req.params.id
          const aulaId = Number(aulaIdRaw)

          if (!Number.isSafeInteger(aulaId) || aulaId < 1 || aulaId > 2147483647) {
            return next(new BadRequestError('aulaId invalido'))
          }

          const aula = await prisma.aula.findUnique({
            where: { id: aulaId },
            include: {
              coordinadores: { select: { id: true } },
              referentes: { select: { id: true, ...selectVinculos } },
              formadores: { select: { id: true } },
            },
          })

          if (!aula) return next(new NotFoundError('Aula no encontrada'))

          res.locals.canReadDocuments = user.rol === 'ADMIN' ||
            (user.rol === 'REFERENTE' && aula.referentes.some(
              person => person.id === user.id && institutosDe(person).includes(aula.institutoId),
            ))

          const pertenece = res.locals.canReadDocuments ||
            (user.rol === 'COORDINADOR' && aula.coordinadores.some(u => u.id === user.id)) ||
            (user.rol === 'FORMADOR' && aula.formadores.some(u => u.id === user.id))

          if (!pertenece) {
            return next(new ForbiddenError('Acceso no permitido'))
          }

          return next()
        }

        default:
          return next(new BadRequestError('Tipo de recurso no soportado'))
      }
    } catch (err) {
      return next(err)
    }
  }
}
