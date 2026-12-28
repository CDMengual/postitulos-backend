import { Prisma } from '@prisma/client'
import prisma from '../../infrastructure/database/prisma'
import { institutosDe, selectVinculos } from '../institutos/vinculos'

// El rol actual determina qué relación del equipo sigue siendo válida.
export async function alcanceAulas(id: number, rol: string): Promise<Prisma.AulaWhereInput> {
  if (rol === 'ADMIN') return {}
  if (rol === 'FORMADOR') return { formadores: { some: { id } } }
  if (rol === 'COORDINADOR') return { coordinadores: { some: { id } } }
  if (rol !== 'REFERENTE') return { id: { in: [] } }
  const user = await prisma.user.findUnique({ where: { id }, select: selectVinculos })
  return {
    referentes: { some: { id } },
    institutoId: { in: user ? institutosDe(user) : [] },
  }
}
