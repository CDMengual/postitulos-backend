import { Prisma, TipoCorte } from '@prisma/client'
import prisma from '../../prisma/client'
import { AppError, BadRequestError, NotFoundError } from '../../errors/app-error'
import { clave, diaLocal, finDia, finMes, inicioDia, periodo, plan, Punto } from './calendario'
import { reconstruir } from './conteo'

type Pedido = {
  usuarioId: number
  tipo: TipoCorte
  fechaCorte?: Date
  observaciones?: string
  aulaId?: number
}
type Tx = Prisma.TransactionClient

export async function capturar(tx: Tx, cohorteId: number, pedido?: Pedido, finalizacion = false) {
  // El cambio de estado, la tarea y el operador comparten el mismo bloqueo.
  await tx.$queryRaw`SELECT id FROM "Cohorte" WHERE id = ${cohorteId} FOR UPDATE`
  const cohorte = await tx.cohorte.findUnique({
    where: { id: cohorteId },
    select: {
      fechaInicio: true, fechaFin: true, estado: true,
      aulas: {
        where: pedido?.aulaId ? { id: pedido.aulaId } : undefined,
        select: { id: true, historialDesde: true, snapshotsMensuales: {
          orderBy: { fechaCorte: 'asc' },
          select: { anio: true, mes: true, tipo: true, origen: true, fechaCorte: true, totalInicial: true, baseParcial: true },
        } },
      },
    },
  })
  if (!cohorte) throw new NotFoundError('Cohorte no encontrada')
  if (!pedido && !finalizacion && cohorte.estado !== 'ACTIVA') return []
  if (pedido && !cohorte.aulas.length) throw new BadRequestError('La cohorte no tiene aulas para el corte')
  const ahora = new Date()
  const inicioPrevisto = cohorte.fechaInicio && inicioDia(cohorte.fechaInicio)
  const finPrevisto = cohorte.fechaFin && finDia(cohorte.fechaFin)
  const final = finalizacion && (!finPrevisto || ahora < finPrevisto) ? ahora : finPrevisto
  if (pedido?.tipo === 'INICIAL' && cohorte.estado !== 'ACTIVA')
    throw new BadRequestError('El inicio manual requiere una cohorte activa')
  if (pedido?.tipo === 'INICIAL' && inicioPrevisto && inicioPrevisto > ahora)
    throw new BadRequestError('La cursada todavía no comenzó')
  if (pedido?.tipo === 'FINAL' && cohorte.estado !== 'FINALIZADA' && (!final || final > ahora))
    throw new BadRequestError('Finalizá la cohorte o esperá al fin de cursada')
  if (pedido?.fechaCorte && pedido.tipo !== 'MENSUAL')
    throw new BadRequestError('Solo el cierre mensual acepta fechaCorte')
  const inserts: Prisma.AulaSnapshotMensualCreateManyInput[] = []
  for (const aula of cohorte.aulas) {
    const previos = aula.snapshotsMensuales
    const inicial = previos.find(p => p.tipo === 'INICIAL')
    const cerrado = previos.find(p => p.tipo === 'FINAL')
    const desde = aula.historialDesde
    const solicitado = inicioPrevisto ?? (pedido?.tipo === 'INICIAL' ? ahora : null)
    const inicio = inicial?.fechaCorte ?? (solicitado && solicitado < desde ? desde : solicitado)
    const limite = cerrado?.fechaCorte ?? final
    const existentes = new Set(previos.map(clave))
    let puntos = plan(inicio, limite, ahora)
    if (pedido) {
      let fechaCorte = ahora
      if (pedido.tipo === 'MENSUAL') {
        if (!inicio) throw new BadRequestError('Registrá primero el comienzo de la cursada')
        fechaCorte = pedido.fechaCorte ? finMes(pedido.fechaCorte) : finMes(diaLocal(ahora), -1)
        if (fechaCorte > ahora || (inicio && fechaCorte < inicio) || (limite && fechaCorte > limite))
          throw new BadRequestError('Mes sin cerrar o fuera de la cursada')
      }
      if (pedido.tipo === 'INICIAL' && inicio) fechaCorte = inicio
      if (pedido.tipo === 'FINAL' && limite && limite <= ahora) fechaCorte = limite
      if (fechaCorte < desde || (pedido.tipo === 'INICIAL' && limite && fechaCorte > limite))
        throw new BadRequestError('No hay historial suficiente para ese corte')
      puntos = [{ tipo: pedido.tipo, fechaCorte }]
    }
    const pendientes = puntos.filter(p => p.fechaCorte >= desde &&
      !existentes.has(clave({ tipo: p.tipo, ...periodo(p.fechaCorte) })))
    if (!pendientes.length) continue
    // Un cierre solicitado antes de la primera ejecución del cron también
    // necesita la población del comienzo, sin crear otro corte implícito.
    const reconstruirBase = inicio && !inicial && pendientes[0].fechaCorte > inicio
    const calculos: Punto[] = reconstruirBase
      ? [{ tipo: 'INICIAL', fechaCorte: inicio }, ...pendientes]
      : pendientes
    const eventos = await tx.historialEstadoCursante.findMany({
      where: { aulaId: aula.id, fecha: { lte: pendientes[pendientes.length - 1].fechaCorte } },
      select: { fecha: true, matriculaId: true, estado: true, documentacion: true, evento: true },
      orderBy: [{ fecha: 'asc' }, { id: 'asc' }],
    })
    let base = inicial?.totalInicial ?? previos.find(p => p.tipo === 'MENSUAL' && p.origen === 'LEGADO')?.totalInicial
    const parcial = inicial?.baseParcial ?? (!inicio || inicio > ahora || !!(solicitado && solicitado < desde))
    for (const foto of reconstruir(eventos, calculos, inicio)) {
      if (foto.tipo === 'INICIAL' && base === undefined) base = foto.totalFoto
      if (reconstruirBase && foto.tipo === 'INICIAL') continue
      inserts.push({
        ...foto, ...periodo(foto.fechaCorte), aulaId: aula.id, totalInicial: base ?? foto.totalFoto,
        baseParcial: parcial || base === undefined,
        tardio: ahora.getTime() - foto.fechaCorte.getTime() > 3600000,
        origen: pedido ? 'ADMIN' : 'AUTOMATICO', usuarioId: pedido?.usuarioId,
        observaciones: pedido?.observaciones, createdAt: ahora,
      })
    }
  }
  if (!inserts.length) {
    if (pedido) throw new AppError('El corte ya existe. Se conservó el original', 409)
    return []
  }
  return tx.aulaSnapshotMensual.createManyAndReturn({ data: inserts })
}

export async function cierreManual(cohorteId: number | null, pedido: Pedido) {
  return prisma.$transaction(async tx => {
    if (pedido.aulaId) {
      const aula = await tx.aula.findUnique({ where: { id: pedido.aulaId }, select: { cohorteId: true } })
      if (!aula) throw new NotFoundError('Aula no encontrada')
      cohorteId = aula.cohorteId
    }
    if (!cohorteId) throw new BadRequestError('Falta la cohorte')
    return capturar(tx, cohorteId, pedido)
  }, { timeout: 60000 })
}

export async function ejecutarPendientes() {
  const cohortes = await prisma.cohorte.findMany({ where: { estado: 'ACTIVA' }, select: { id: true } })
  let fallos = 0
  for (const { id } of cohortes) {
    try {
      const filas = await prisma.$transaction(tx => capturar(tx, id), { timeout: 60000 })
      console.info({ cohorteId: id, cortes: filas.length, tardios: filas.filter(f => f.tardio).length })
    } catch (error) {
      fallos++
      console.error({ cohorteId: id, error: error instanceof Prisma.PrismaClientKnownRequestError ? error.code : 'ERROR_CIERRE' })
    }
  }
  if (fallos) throw new Error('Cohortes con error: ' + fallos)
}
