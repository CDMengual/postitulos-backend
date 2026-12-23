import { Prisma } from '@prisma/client'
import { Router } from 'express'
import { BadRequestError } from '../../errors/app-error'
import { authMiddleware } from '../../middlewares/authMiddleware'
import { requireRoles } from '../../middlewares/roleMiddleware'
import prisma from '../../prisma/client'
import { sendSuccess } from '../../shared/http/response'

function day(value: unknown) {
  if (!value) return undefined
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) throw new BadRequestError('Fecha inválida')
  const date = new Date(value + 'T00:00:00-03:00')
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BadRequestError('Fecha inválida')
  }
  return date
}

function positive(value: unknown, max = 2147483647) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || Number(value) > max) {
    throw new BadRequestError('Número de filtro inválido')
  }
  return Number(value)
}

export function filtros(query: Record<string, unknown>) {
  const page = positive(query.page ?? '1', 1000000)
  const limit = positive(query.limit ?? '25', 100)
  const desde = day(query.desde)
  const hasta = day(query.hasta)
  if (desde && hasta && desde > hasta) throw new BadRequestError('Revisá el intervalo de fechas')
  const where: Prisma.EventoAuditoriaWhereInput = {}
  if (desde || hasta) where.fecha = { gte: desde, lt: hasta && new Date(hasta.getTime() + 86400000) }
  for (const key of ['modulo', 'accion'] as const) {
    const value = query[key]
    if (!value) continue
    if (typeof value !== 'string' || value.length > 80) throw new BadRequestError('Filtro inválido')
    where[key] = value
  }
  if (query.usuarioId) where.usuarioId = query.usuarioId === 'anonimo' ? null : positive(query.usuarioId)
  if (query.registroId) where.registroId = positive(query.registroId)
  if (query.resultado === 'ok') where.codigo = { lt: 400 }
  else if (query.resultado === 'error') where.codigo = { gte: 400 }
  else if (query.resultado) throw new BadRequestError('Resultado inválido')
  return { page, limit, where }
}

export const auditoriaRoutes = Router()
auditoriaRoutes.use(authMiddleware, requireRoles('ADMIN'), (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store')
  next()
})

type Actividad = { ingresos: number; casos: number; revisiones: number; verificadas: number }
const metricas = Prisma.sql`count(*) FILTER (WHERE accion = 'Inicio de sesión')::int AS ingresos,
      count(DISTINCT "registroId") FILTER (WHERE modulo = 'Inscripciones'
        AND accion IN ('Revisión de documento','Cambio de documentación','Cambio de estado','Asignación de instituto','Edición'))::int AS casos,
      count(*) FILTER (WHERE accion = 'Revisión de documento')::int AS revisiones,
      count(DISTINCT "registroId") FILTER (WHERE modulo = 'Inscripciones' AND accion = 'Cambio de documentación'
        AND detalle IN ('VERIFICADA','PENDIENTE → VERIFICADA','NO_CORRESPONDE → VERIFICADA'))::int AS verificadas
    `
const periodo = Prisma.sql`codigo BETWEEN 200 AND 299
    AND fecha >= (date_trunc('day', now() AT TIME ZONE 'America/Argentina/Buenos_Aires') - interval '29 days')
      AT TIME ZONE 'America/Argentina/Buenos_Aires'`
auditoriaRoutes.get('/actividad/:id', async (req, res) => {
  const id = positive(req.params.id)
  const [summary] = await prisma.$queryRaw<Actividad[]>`
    SELECT ${metricas} FROM "EventoAuditoria" WHERE "usuarioId" = ${id} AND ${periodo}`
  return sendSuccess(res, 'Actividad', summary)
})

auditoriaRoutes.get('/seguimiento', async (_req, res) => {
  const [carga, referentes, actividad] = await prisma.$transaction([
    prisma.$queryRaw<object[]>`
      SELECT i."institutoId", COALESCE(t.nombre,'Sin instituto') AS instituto, i."cohorteId",
        concat(p.nombre, ' · ', COALESCE(c.nombre, c.anio::text), ' #', c.id) AS cohorte,
        count(*) FILTER (WHERE i.documentacion = 'VERIFICADA')::int AS verificadas,
        count(*) FILTER (WHERE i.documentacion = 'PENDIENTE')::int AS pendientes,
        count(*) FILTER (WHERE i.documentacion = 'NO_CORRESPONDE')::int AS exentas
      FROM "Inscripto" i LEFT JOIN "Instituto" t ON t.id = i."institutoId"
      JOIN "Cohorte" c ON c.id = i."cohorteId" JOIN "Postitulo" p ON p.id = c."postituloId"
      WHERE i.estado <> 'RECHAZADA'
      GROUP BY i."institutoId", t.nombre, i."cohorteId", c.id, p.nombre
      ORDER BY c.anio DESC, p.nombre`,
    prisma.user.findMany({
      where: { rol: 'REFERENTE' }, orderBy: [{ apellido: 'asc' }, { nombre: 'asc' }],
      select: { id: true, nombre: true, apellido: true, activo: true, ultimoAcceso: true,
        institutoId: true, instituto: { select: { nombre: true } }, institutosAdicionales:{select:{nombre:true}} },
    }),
    prisma.$queryRaw<(Actividad & {usuarioId:number})[]>`
      SELECT "usuarioId", ${metricas} FROM "EventoAuditoria"
      WHERE ${periodo} AND rol = 'REFERENTE' AND "usuarioId" IS NOT NULL GROUP BY "usuarioId"`,
  ])
  const stats = new Map(actividad.map(a => [a.usuarioId, a]))
  return sendSuccess(res, 'Seguimiento', { carga, referentes: referentes.map(u => ({
    id: u.id, nombre: u.apellido + ', ' + u.nombre, activo: u.activo, ultimoAcceso: u.ultimoAcceso,
    instituto: [u.instituto?.nombre,...(u.institutosAdicionales??[]).map(i=>i.nombre)].filter(Boolean).join(' · ') || 'Sin instituto', institutoId: u.institutoId,
    ingresos: 0, casos: 0, verificadas: 0, revisiones: 0, ...stats.get(u.id),
  })) })
})

async function caso(value: unknown): Promise<Prisma.EventoAuditoriaWhereInput> {
  if (typeof value !== 'string' || !value.trim() || value.length > 254) throw new BadRequestError('Indicá DNI o correo')
  const input = value.trim()
  const dni = input.replace(/[. ]/g, '')
  const match = /^[0-9]{1,10}$/.test(dni) ? Prisma.sql`dni = ${dni}`
    : /^[^@\s]+@[^@\s]+$/.test(input) ? Prisma.sql`lower(email) = lower(${input})` : null
  if (!match) throw new BadRequestError('Indicá DNI o correo completo')
  const rows = await prisma.$queryRaw<{id:number; tipo:string}[]>`
    SELECT id, 'i' AS tipo FROM "Inscripto" WHERE ${match}
    UNION ALL SELECT id, 'c' AS tipo FROM "Cursante" WHERE ${match}`
  const ids = (tipo: string) => rows.filter(r => r.tipo === tipo).map(r => r.id)
  const cursantes = ids('c')
  return { OR: [
    { modulo: 'Inscripciones', registroId: { in: ids('i') } },
    { modulo: 'Cursantes', registroId: { in: cursantes } },
    ...cursantes.map(id => ({ modulo: 'Aulas', OR: [
      { detalle: 'Cursante #' + id }, { detalle: { startsWith: 'Cursante #' + id + ' · ' } },
    ] })),
  ] }
}

async function referencias(items: Prisma.EventoAuditoriaGetPayload<{}>[]) {
  const refs = new Map<string, string>()
  const ids = (modulo: string) => items.flatMap(e => e.modulo === modulo && e.registroId ? [e.registroId] : [])
  const person = { id: true, nombre: true, apellido: true }
  const loaders = {
    Formularios: (id: number[]) => prisma.formulario.findMany({ where: { id: { in: id } }, select: { id: true, nombre: true } }),
    Inscripciones: async (id: number[]) => (await prisma.inscripto.findMany({
      where: { id: { in: id } }, select: { ...person, cohorte: { select: { nombre: true, anio: true, postitulo: { select: { nombre: true } } } } },
    })).map(r => ({ id: r.id, nombre: r.apellido + ', ' + r.nombre + ' · ' + r.cohorte.postitulo.nombre + ' · ' + (r.cohorte.nombre || r.cohorte.anio) })),
    Cursantes: (id: number[]) => prisma.cursante.findMany({ where: { id: { in: id } }, select: person }),
    Usuarios: (id: number[]) => prisma.user.findMany({ where: { id: { in: id } }, select: person }),
    Aulas: (id: number[]) => prisma.aula.findMany({ where: { id: { in: id } }, select: { id: true, nombre: true } }),
    Institutos: (id: number[]) => prisma.instituto.findMany({ where: { id: { in: id } }, select: { id: true, nombre: true } }),
    Postítulos: (id: number[]) => prisma.postitulo.findMany({ where: { id: { in: id } }, select: { id: true, nombre: true } }),
    Cohortes: (id: number[]) => prisma.cohorte.findMany({ where: { id: { in: id } }, select: { id: true, nombre: true, anio: true } }),
  }
  await Promise.all(Object.entries(loaders).map(async ([modulo, load]) => {
    const targets = [...new Set(ids(modulo))]
    if (!targets.length) return
    for (const r of await load(targets)) {
      refs.set(modulo + r.id, 'apellido' in r ? r.apellido + ', ' + r.nombre : r.nombre || ('anio' in r ? String(r.anio) : modulo))
    }
  }))
  return items.map(e => ({ ...e, referencia: refs.get(e.modulo + e.registroId) }))
}

const consultar: import('express').RequestHandler = async (req, res) => {
  const { page, limit, where } = filtros(req.query)
  if (req.method === 'POST') where.AND = await caso(req.body?.caso)
  const events = prisma.eventoAuditoria
  const [items, total] = await prisma.$transaction([
    events.findMany({ where, orderBy: [{ fecha: 'desc' }, { id: 'desc' }], skip: (page - 1) * limit, take: limit }),
    events.count({ where }),
  ])
  const options = req.query.opciones !== '0'
  const [opciones, actors, enriched] = await Promise.all([
    options ? events.groupBy({ by: ['modulo', 'accion'], orderBy: { accion: 'asc' } }) : [],
    options ? events.groupBy({ by: ['usuarioId'], where: { usuarioId: { not: null } }, orderBy: { usuarioId: 'asc' } }) : items,
    referencias(items),
  ])
  const ids = [...new Set(actors.flatMap(row => row.usuarioId === null ? [] : [row.usuarioId]))]
  const users = await prisma.user.findMany({
    where: { id: { in: ids } }, select: { id: true, nombre: true, apellido: true },
  })
  const names = new Map(users.map(u => [u.id, u.apellido + ', ' + u.nombre]))
  const usuarios = ids.map(id => ({ id, nombre: names.get(id) ?? 'Usuario eliminado' }))
  return sendSuccess(res, 'Auditoría', { items: enriched, total, opciones, usuarios, page, limit })
}
auditoriaRoutes.get('/', consultar)
auditoriaRoutes.post('/buscar', consultar)
