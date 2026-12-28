import { createHash } from 'node:crypto'
import rateLimit from 'express-rate-limit'

const buildLimiter = ({
  windowMs,
  max,
  login = false,
  message,
}: {
  windowMs: number
  login?: boolean
  max: number
  message: string
}) =>
  rateLimit({
    windowMs,
    max,
    skipSuccessfulRequests: login,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message,
      meta: {
        code: 429,
      },
    },
  })

export const authLoginRateLimit = buildLimiter({
  windowMs: 15 * 60 * 1000,
  login: true,
  max: 10,
  message: 'Demasiados intentos de inicio de sesion. Intente nuevamente mas tarde.',
})

// Evita almacenar el correo en las claves del limitador.
export const accountLoginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip: req => typeof req.body?.email !== 'string' || !req.body.email.trim(),
  keyGenerator: req => createHash('sha256').update(req.body.email.trim().toLowerCase()).digest('hex'),
  message: { success: false, message: 'Demasiados intentos de inicio de sesion. Intente nuevamente mas tarde.', meta: { code: 429 } },
})

export const publicUploadRateLimit = buildLimiter({
  windowMs: 10 * 60 * 1000,
  max: 200,
  message: 'Demasiadas solicitudes de firma de carga. Intente nuevamente mas tarde.',
})

export const publicInscripcionRateLimit = buildLimiter({
  windowMs: 10 * 60 * 1000,
  max: 60,
  message: 'Demasiadas solicitudes de inscripcion. Intente nuevamente mas tarde.',
})
