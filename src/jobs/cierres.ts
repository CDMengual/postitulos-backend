import 'dotenv/config'
import prisma from '../prisma/client'
import { ejecutarPendientes } from '../modules/cierres/cierres.service'
import { destinoDemoValido } from './destinoDemo'

async function iniciar() {
  if (process.env.GITHUB_ACTIONS === 'true' || process.env.CIERRES_MODO !== undefined) {
    const modo = process.env.CIERRES_MODO
    if (!destinoDemoValido(process.env.DATABASE_URL, process.env.CIERRES_PROYECTO) ||
        (modo !== 'guardar' && modo !== 'verificar')) {
      throw new Error('Configuración inválida')
    }
    const [schema] = await prisma.$queryRaw<{ listo: boolean }[]>`
      SELECT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = '"CursanteAula"'::regclass
          AND tgname = 'historial_matricula' AND tgenabled IN ('O','A')
      ) AS listo`
    if (!schema?.listo) throw new Error('Falta la migración de cierres')
    await prisma.historialEstadoCursante.findFirst({ select: { id: true } })
    await prisma.aulaSnapshotMensual.findFirst({ select: { tipo: true, baseParcial: true } })
    console.info('Proyecto de demo, conexión y esquema verificados')
    if (modo === 'verificar') return
  }
  await ejecutarPendientes()
}

iniciar().catch(() => {
  console.error('Falló el proceso de cierres estadísticos')
  process.exitCode = 1
}).finally(() => prisma.$disconnect())
