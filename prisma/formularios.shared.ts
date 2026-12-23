import { PrismaClient } from '@prisma/client'

import type { Campo } from '../src/modules/formularios/base'
export { BASE_CAMPOS_COMUNES, type Campo } from '../src/modules/formularios/base'

export async function getPostituloIdByCodigo(prisma: PrismaClient, codigo: string) {
  const postitulo = await prisma.postitulo.findFirst({
    where: { codigo },
    select: { id: true },
  })

  if (!postitulo) {
    throw new Error(`No se encontro el postitulo con codigo ${codigo}`)
  }

  return postitulo.id
}

export async function upsertFormularioPrincipalByPostitulo(
  prisma: PrismaClient,
  params: {
    postituloId: number
    nombre: string
    descripcion: string
    campos: Campo[]
  },
) {
  const existente = await prisma.formulario.findFirst({
    where: { postituloId: params.postituloId },
    orderBy: { id: 'asc' },
    select: { id: true },
  })

  if (existente) {
    return prisma.formulario.update({
      where: { id: existente.id },
      data: {
        nombre: params.nombre,
        descripcion: params.descripcion,
        campos: params.campos,
      },
    })
  }

  return prisma.formulario.create({
    data: {
      postituloId: params.postituloId,
      nombre: params.nombre,
      descripcion: params.descripcion,
      campos: params.campos,
    },
  })
}
