import prisma from '../../infrastructure/database/prisma'

import { AppError, BadRequestError } from '../../errors/app-error'
import { institutosDe, selectVinculos } from './vinculos'
import { Prisma } from '@prisma/client'

const persona = { id:true, nombre:true, apellido:true, activo:true } as const
const referentes = { where: { rol: 'REFERENTE' }, select: persona } as const
const incluir = {
  distrito: { include: { region:true } },
  usuarios: referentes,
  referentesAdicionales: referentes,
} as const

export const institutoRepository = {
  findMany() {
    return prisma.instituto.findMany({
      include: incluir,
      orderBy: { distrito: { regionId: 'asc' } },
    })
  },

  findById(id: number) {
    return prisma.instituto.findUnique({
      where: { id },
      include: incluir,
    })
  },

  disponibles() {
    return prisma.user.findMany({
      where:{ rol:'REFERENTE', activo:true }, select:persona, orderBy:[{apellido:'asc'},{nombre:'asc'}],
    })
  },

  guardar(id: number | null, data: Prisma.InstitutoUpdateInput, agregar: number[], quitar: number[]) {
    return prisma.$transaction(async tx => {
      const row = id === null
        ? await tx.instituto.create({data:data as Prisma.InstitutoCreateInput})
        : await tx.instituto.update({where:{id}, data})
      const ids = [...agregar,...quitar]
      if (ids.length) {
        const users = await tx.user.findMany({where:{id:{in:ids},rol:'REFERENTE'},select:{id:true,activo:true,...selectVinculos}})
        if(users.length!==ids.length) throw new BadRequestError('Revisá los referentes seleccionados')
        for(const user of users) {
          const alta = agregar.includes(user.id)
          if(alta && !user.activo) throw new BadRequestError('Solo se pueden asociar referentes activos')
          const actuales = institutosDe(user)
          if(actuales.includes(row.id) === alta) continue
          const [primero,...otros] = alta ? [...actuales,row.id] : actuales.filter(i=>i!==row.id)
          await tx.user.update({where:{id:user.id},data:{
            institutoId:primero ?? null, institutosAdicionales:{set:otros.map(id=>({id}))},
            sessionVersion:{increment:1},
          }})
        }
      }
      return tx.instituto.findUniqueOrThrow({where:{id:row.id},include:incluir})
    },{isolationLevel:'Serializable'}).catch(error=>{
      if(error.code==='P2034') throw new AppError('Hubo cambios simultáneos. Actualizá el listado.',409)
      throw error
    })
  },

  delete(id: number) {
    return prisma.instituto.delete({
      where: { id },
    })
  },

  countByDistritoId(distritoId: number) {
    return prisma.distrito.count({
      where: { id: distritoId },
    })
  },
}
