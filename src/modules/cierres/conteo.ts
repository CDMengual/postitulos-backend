import type { HistorialEstadoCursante } from '@prisma/client'
import type { Punto } from './calendario'

type Evento = Pick<HistorialEstadoCursante, 'fecha' | 'evento' | 'matriculaId' | 'estado' | 'documentacion'>

// Una sola pasada cronológica por aula. DESVINCULACION quita la matrícula,
// mientras BAJA la conserva como parte de la historia académica.
export function reconstruir(eventos: Evento[], puntos: Punto[], inicio: Date | null) {
  const vigentes = new Map<number, Evento>()
  let cursor = 0
  let altas = 0
  return puntos.map(punto => {
    while (cursor < eventos.length && eventos[cursor].fecha <= punto.fechaCorte) {
      const e = eventos[cursor++]
      if (e.estado === null) vigentes.delete(e.matriculaId)
      else vigentes.set(e.matriculaId, e)
      if (inicio && e.evento === 'ALTA' && e.fecha > inicio) altas++
    }
    const estado = { ACTIVO: 0, BAJA: 0, ADEUDA: 0, FINALIZADO: 0 }
    const docs = { VERIFICADA: 0, PENDIENTE: 0, NO_CORRESPONDE: 0 }
    for (const e of vigentes.values()) {
      if (e.estado) estado[e.estado]++
      if (e.documentacion) docs[e.documentacion]++
    }
    return {
      ...punto, activos: estado.ACTIVO, baja: estado.BAJA, adeuda: estado.ADEUDA,
      finalizado: estado.FINALIZADO, totalFoto: vigentes.size, verificadas: docs.VERIFICADA,
      pendientes: docs.PENDIENTE, noCorresponde: docs.NO_CORRESPONDE,
      incorporaciones: inicio && punto.fechaCorte >= inicio ? altas : null,
    }
  })
}
