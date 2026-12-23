import { BadRequestError, ForbiddenError } from '../../errors/app-error'

export type Vinculos = { institutoId: number | null; institutosAdicionales?: { id: number }[] }
export const selectVinculos = { institutoId: true, institutosAdicionales: { select: { id: true } } } as const
export function institutosDe(user: Vinculos) {
  return [...new Set([...(user.institutoId ? [user.institutoId] : []),
    ...(user.institutosAdicionales ?? []).map(i => i.id)])]
}

export type FiltroInstituto = number | { in: number[] }
export function filtroReferente(user: Vinculos | null, solicitado?: number): FiltroInstituto {
  const ids = user ? institutosDe(user) : []
  if (!ids.length) throw new ForbiddenError('El referente no tiene instituto asignado')
  if (solicitado !== undefined) {
    if (!ids.includes(solicitado)) throw new ForbiddenError('Instituto no asignado')
    return solicitado
  }
  return ids.length === 1 ? ids[0] : { in: ids }
}
export function permiteInstituto(filtro: FiltroInstituto | undefined, id: number | null) {
  return filtro === undefined || (typeof filtro === 'number' ? filtro === id : id !== null && filtro.in.includes(id))
}
export function institutoDeAula(user: Vinculos | null, solicitado?: number) {
  const filtro = filtroReferente(user, solicitado)
  if (typeof filtro !== 'number') throw new BadRequestError('Elegí el instituto del aula para este referente')
  return filtro
}
export function listaIds(valor: unknown) {
  if (!Array.isArray(valor) || valor.some(id => !Number.isInteger(id) || id < 1 || id > 2147483647))
    throw new BadRequestError('Identificadores inválidos')
  return [...new Set<number>(valor)]
}
