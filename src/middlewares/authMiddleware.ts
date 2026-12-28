import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { UnauthorizedError } from '../errors/app-error'

import { userRepository } from '../modules/users/user.repository'
import { AUTH_COOKIE_NAME, getAuthCookieClearOptions } from '../shared/http/auth-cookie'

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.auth_token
  if (!token) return next(new UnauthorizedError('No autorizado'))

  const reject = () => {
    res.clearCookie(AUTH_COOKIE_NAME, getAuthCookieClearOptions())
    return next(new UnauthorizedError('Token invalido o expirado'))
  }
  let decoded
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET as string, { algorithms: ['HS256'] })
  } catch {
    return reject()
  }
  if (typeof decoded === 'string' || !decoded.jti || !decoded.exp || !Number.isSafeInteger(decoded.id) ||
      !Number.isSafeInteger(decoded.sessionVersion)) return reject()

  const user = await userRepository.findSession(decoded.id, decoded.jti)
  if (!user?.activo || user.sessionVersion !== decoded.sessionVersion) return reject()
  req.user = { id: user.id, email: user.email, rol: user.rol }
  return next()
}
