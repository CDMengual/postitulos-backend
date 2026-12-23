require('dotenv').config({ quiet: true })
const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcrypt')
const { randomBytes } = require('node:crypto')
const { createInterface } = require('node:readline/promises')

async function resetPassword(prisma, input) {
  const email = (await input.question('Email de la cuenta: ')).trim().toLowerCase()
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (!user) return console.log('No existe una cuenta con ese email.')
  const answer = await input.question(`¿Restablecer la contraseña de ${email}? Escribí SI para confirmar: `)
  if (answer.trim().toUpperCase() !== 'SI') return console.log('Operación cancelada.')

  const password = randomBytes(18).toString('base64url')
  const hash = await bcrypt.hash(password, 10)
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id, email },
      data: { password: hash, sessionVersion: { increment: 1 } },
      select: { id: true },
    }),
    prisma.eventoAuditoria.create({
      data: { modulo: 'Usuarios', accion: 'Restablecimiento de contraseña', rol: 'CONSOLA', registroId: user.id, codigo: 200 },
    }),
  ])
  console.log('Nueva contraseña (se muestra una sola vez):', password)
}

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error()
  const prisma = new PrismaClient()
  const input = createInterface({ input: process.stdin, output: process.stdout })
  try {
    await resetPassword(prisma, input)
  } finally {
    input.close()
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  main().catch(() => {
    console.error('No se pudo completar el restablecimiento. Revisá la terminal y la conexión a la base.')
    process.exitCode = 1
  })
}
module.exports = resetPassword
