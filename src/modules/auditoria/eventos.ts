import { RequestHandler } from 'express'
import prisma from '../../prisma/client'

const modulos: Record<string, string> = {
  formularios: 'Formularios',
  users: 'Usuarios', institutos: 'Institutos', postitulos: 'Postítulos', aulas: 'Aulas',
  cohortes: 'Cohortes', cursantes: 'Cursantes', inscripciones: 'Inscripciones',
  auth: 'Acceso', public: 'Inscripciones',
}
const acciones: Record<string, string> = {
  'POST auth/login': 'Inicio de sesión',
  'POST auth/logout': 'Cierre de sesión',
  'PATCH auth/change-password': 'Cambio de contraseña',
  'PATCH users/#/estado': 'Cambio de acceso',
  'POST users/#/revocar-sesiones': 'Revocación de sesiones',
  'POST public/cohortes/#/inscripciones': 'Inscripción pública',
  'POST inscripciones/import': 'Importación de inscripciones',
  'PATCH inscripciones/institutos/asignacion-masiva': 'Asignación masiva de institutos',
  'PATCH inscripciones/#/instituto': 'Asignación de instituto',
  'PATCH inscripciones/#/documentacion': 'Cambio de documentación',
  'PATCH inscripciones/#/estado': 'Cambio de estado',
  'PATCH cohortes/#/estado': 'Cambio de estado',
  'POST aulas/massive': 'Creación masiva de aulas',
  'POST aulas/snapshots-mensuales': 'Corte mensual de cohorte',
  'POST aulas/#/snapshots-mensuales': 'Corte mensual de aula',
  'POST aulas/#/cursantes': 'Alta en aula',
  'POST aulas/#/cursantes/import': 'Importación de cursantes',
  'DELETE aulas/#/cursantes/#': 'Desvinculación de cursante',
  'PATCH aulas/#/cursantes/#': 'Edición de observaciones',
  'PATCH aulas/#/cursantes/#/estado': 'Cambio de estado de cursante',
  'PATCH aulas/#/cursantes/#/documentacion': 'Cambio de documentación',
  'POST cursantes/#/asignar-aula': 'Asignación de aula',
}
const valores = new Set([
  'PENDIENTE', 'ASIGNADA', 'RECHAZADA', 'LISTA_ESPERA', 'INSCRIPCION', 'ACTIVA', 'INACTIVA',
  'FINALIZADA', 'CANCELADA', 'ACTIVO', 'ADEUDA', 'BAJA', 'FINALIZADO', 'VERIFICADA',
  'NO_CORRESPONDE', 'VERIFICADO', 'OBSERVADO', 'ADMIN', 'REFERENTE', 'COORDINADOR', 'FORMADOR',
])
const campos = [
  'nombre', 'apellido', 'dni', 'email', 'celular', 'rol', 'institutoId', 'observaciones',
  'campos', 'postituloId', 'prioridad', 'condicionada', 'fechaInicio', 'fechaFin', 'fechaInicioInscripcion',
  'fechaFinInscripcion', 'cupos', 'cuposListaEspera', 'formularioId', 'codigo', 'descripcion',
]

function id(value: unknown) {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 && n <= 2147483647 ? n : null
}

export function operacion(method: string, path: string) {
  const parts = path.toLowerCase().replace(/^\/api\//, '').replace(/\/$/, '').split('/')
  const [resource, target, , related] = parts
  const modulo = modulos[resource]
  if (typeof modulo !== 'string') return
  const route = parts.map(p => /^\d+$/.test(p) ? '#' : p).join('/')
  let accion = acciones[method + ' ' + route]
  const documento = route.match(/^(inscripciones\/#|aulas\/#\/cursantes\/#)\/documentos\/(dni|titulo)(\/url)?$/)
  if (documento) {
    if (method === 'GET' && documento[3]) accion = 'Emisión de enlace'
    if (method === 'PATCH' && !documento[3]) accion = 'Revisión de documento'
  }
  if (method === 'POST' && parts.length === 1) accion = 'Creación'
  if (parts.length === 2 && id(target)) {
    if (method === 'PATCH') accion = 'Edición'
    if (method === 'DELETE') accion = 'Eliminación'
  }
  if (!accion) return
  const detalle: string[] = []
  if (resource === 'aulas' && id(related)) detalle.push('Cursante #' + id(related))
  if (resource === 'public' && id(parts[2])) detalle.push('Cohorte #' + id(parts[2]))
  if (documento) detalle.push(documento[2] === 'dni' ? 'DNI' : 'Título')
  return { modulo, accion, registroId: id(target), detalle }
}

// Se extraen únicamente identificadores y enumeraciones. Nunca se persisten
// cuerpos, URLs, cookies, contraseñas, nombres de archivo ni texto libre.
export const auditMiddleware: RequestHandler = (req, res, next) => {
  const event = operacion(req.method, req.path)
  if (!event) return next()
  res.locals.auditSuccess = (data: Record<string, unknown> | null) => {
    if (event.modulo !== 'Acceso') event.registroId ??= id(data?.id)
    if (event.modulo === 'Institutos') {
      for (const key of ['agregarReferentes','quitarReferentes']) {
        const ids = req.body?.[key]
        if (Array.isArray(ids) && ids.length && ids.every(Number.isSafeInteger))
          event.detalle.push((key==='agregarReferentes'?'Referentes asociados #':'Referentes desvinculados #')+ids.join(', #'))
      }
    }
    if (event.modulo === 'Usuarios' && Array.isArray(req.body?.institutoIds))
      event.detalle.push('Institutos: '+(req.body.institutoIds.join(', ') || 'sin asignar'))
    if (event.modulo === 'Formularios' && event.accion === 'Creación' && id(req.body?.origenId)) {
      event.accion = 'Duplicación'
      event.detalle.push('Formulario original #' + id(req.body.origenId))
    }
    if (event.accion === 'Edición' && req.body) {
      const enviados = campos.filter(key => Object.prototype.hasOwnProperty.call(req.body, key))
      if (enviados.length) event.detalle.push('Campos enviados: ' + enviados.join(', '))
      if (event.modulo === 'Usuarios' && req.body.password) event.detalle.push('Cambio de clave')
    }
    if (data && typeof data.activo === 'boolean' && event.accion === 'Cambio de acceso') {
      event.detalle.push(data.activo ? 'Cuenta activada' : 'Cuenta desactivada')
    }
    if (data && typeof data === 'object' && 'anterior' in data) {
      const label = (v: unknown) => v === null ? 'Sin revisión' : typeof v === 'string' && valores.has(v) ? v : undefined
      const before = label(data.anterior)
      const after = label(data.estado ?? data.documentacion ?? data.revision)
      if (before && after) event.detalle.push(before + ' → ' + after)
    } else {
      if (data?.revision === null) event.detalle.push('Sin revisión')
      for (const value of [data?.estado, data?.documentacion, data?.revision, data?.rol]) {
        if (typeof value === 'string' && valores.has(value)) event.detalle.push(value)
      }
    }
    if (id(data?.institutoId)) event.detalle.push('Instituto #' + id(data?.institutoId))
    if (id(data?.cohorteId) && event.accion !== 'Inscripción pública') event.detalle.push('Cohorte #' + id(data?.cohorteId))
    if (event.accion === 'Asignación de aula' && id(req.body?.aulaId)) event.detalle.push('Aula #' + id(req.body.aulaId))
    const count = Array.isArray(data) ? data.length : data?.creadas ?? data?.total
    if (typeof count === 'number' && Number.isSafeInteger(count)) event.detalle.push('Cantidad: ' + count)
  }
  res.once('finish', () => {
    const codigo = res.statusCode
    if (!req.user && event.modulo !== 'Acceso' && (codigo >= 400 || event.accion !== 'Inscripción pública')) return
    if (codigo === 429 || (event.accion === 'Cierre de sesión' && !req.user)) return
    void prisma.eventoAuditoria.create({
      data: {
        ...event, codigo, usuarioId: req.user?.id ?? null, rol: req.user?.rol ?? null,
        detalle: event.detalle.join(' · ') || null,
      },
    }).catch(() => console.error('No se pudo registrar la auditoría', event.modulo, event.accion, codigo))
  })
  next()
}
