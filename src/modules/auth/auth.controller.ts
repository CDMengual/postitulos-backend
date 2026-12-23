import { Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import * as authService from './auth.service'
import { sendSuccess, sendError } from '../../shared/http/response'
import { authSchema } from './auth.schema'
import {
  AUTH_COOKIE_NAME,
  getAuthCookieClearOptions,
  getAuthCookieOptions,
} from '../../shared/http/auth-cookie'

export const authController = {
  async login(req: Request, res: Response) {
    const input = authSchema.parseLogin((req.body || {}) as Record<string, unknown>)
    const { user, token } = await authService.login(input.email, input.password)
    req.user = { id: user.id, rol: user.rol, email: user.email }

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions())

    return sendSuccess(res, 'Login exitoso', { user })
  },

  async logout(req: Request, res: Response) {
    // El cierre sigue siendo posible aunque la cookie haya vencido.
    try {
      const claims = jwt.verify(req.cookies?.[AUTH_COOKIE_NAME], process.env.JWT_SECRET!, { algorithms: ['HS256'] })
      if (typeof claims !== 'string' && Number.isSafeInteger(claims.id) && typeof claims.rol === 'string') {
        req.user = { id: claims.id, rol: claims.rol, email: claims.email }
      }
    } catch {
      // Sin identidad verificable, solo se elimina la cookie.
    }
    res.clearCookie(AUTH_COOKIE_NAME, getAuthCookieClearOptions())
    return sendSuccess(res, 'Sesion cerrada correctamente')
  },

  async getCurrentUser(req: Request, res: Response) {
    const userId = req.user?.id
    if (!userId) return sendError(res, 'No autorizado', 401)

    const user = await authService.getCurrentUser(userId)
    return sendSuccess(res, 'Usuario autenticado correctamente', user)
  },

  async changePassword(req: Request, res: Response) {
    const userId = req.user?.id
    if (!userId) return sendError(res, 'No autorizado', 401)

    const { currentPassword, newPassword } = authSchema.parseChangePassword(
      (req.body || {}) as Record<string, unknown>,
    )
    await authService.changePassword(userId, currentPassword, newPassword)
    res.clearCookie(AUTH_COOKIE_NAME, getAuthCookieClearOptions())

    return sendSuccess(res, 'Contrasena actualizada correctamente')
  },
}
