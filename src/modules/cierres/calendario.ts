import type { TipoCorte } from '@prisma/client'

// Las fechas de cursada se guardan como días civiles (YYYY-MM-DD en UTC).
// Los cortes son instantes. Buenos Aires usa UTC-3 en los períodos operativos.
const offset = 3 * 3600000
export const diaLocal = (d: Date) => new Date(d.getTime() - offset)
export const inicioDia = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 3))
export const finDia = (d: Date) => new Date(inicioDia(d).getTime() + 86400000 - 1)
export const finMes = (d: Date, delta = 0) =>
  new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1 + delta, 1, 3) - 1)

export type Punto = { tipo: TipoCorte; fechaCorte: Date }
export function periodo(fecha: Date) {
  const local = diaLocal(fecha)
  return { anio: local.getUTCFullYear(), mes: local.getUTCMonth() + 1 }
}

export function plan(inicio: Date | null, final: Date | null, ahora: Date): Punto[] {
  const puntos: Punto[] = []
  const fin = final && final <= ahora ? final : null
  if (inicio && inicio <= ahora && (!fin || inicio <= fin)) {
    puntos.push({ tipo: 'INICIAL', fechaCorte: inicio })
    const primero = diaLocal(inicio)
    for (let i = 0; ; i++) {
      const fechaCorte = finMes(primero, i)
      if (fechaCorte > ahora || (fin && fechaCorte > fin)) break
      puntos.push({ tipo: 'MENSUAL', fechaCorte })
    }
  }
  if (fin) puntos.push({ tipo: 'FINAL', fechaCorte: fin })
  return puntos
}

export function clave(p: { tipo: TipoCorte; anio: number; mes: number }) {
  return p.tipo === 'INICIAL' || p.tipo === 'FINAL' ? p.tipo : p.tipo + '-' + p.anio + '-' + p.mes
}

// Dashboard y series mensuales deben contar cada aula una sola vez por mes.
export function serieMensual<T extends { aulaId: number; anio: number; mes: number; tipo: TipoCorte }>(rows: T[]) {
  const elegidos = new Map<string, T>()
  for (const row of rows) {
    if (row.tipo !== 'FINAL' && row.tipo !== 'MENSUAL') continue
    const key = [row.aulaId, row.anio, row.mes].join('-')
    if (!elegidos.has(key) || row.tipo === 'FINAL') elegidos.set(key, row)
  }
  return Array.from(elegidos.values())
}
