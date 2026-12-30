// Prueba opcional en PostgreSQL embebido. Nunca lee DATABASE_URL.
const { PGlite } = require('@electric-sql/pglite')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const path = require('node:path')

async function run() {
  const db = new PGlite()
  try {
    const dir = path.resolve(__dirname, '../prisma/migrations')
    const dirs = fs.readdirSync(dir).filter(d => /^\d/.test(d)).sort()
    const migrate = d => db.exec(fs.readFileSync(path.join(dir, d, 'migration.sql'), 'utf8'))
    const index = dirs.indexOf('20261230000100_cierres')
    assert.ok(index > 0)
    for (const d of dirs.slice(0, index)) await migrate(d)
    await db.exec(`
      INSERT INTO "Region" VALUES (1);
      INSERT INTO "Distrito" (nombre,"regionId") VALUES ('D',1);
      INSERT INTO "Instituto" (nombre,"distritoId") VALUES ('I',1);
      INSERT INTO "Postitulo" (nombre,"updatedAt") VALUES ('P',now());
      INSERT INTO "Cohorte" (anio,"postituloId","updatedAt") VALUES (2026,1,now());
      INSERT INTO "Aula" (numero,nombre,codigo,"cohorteId","institutoId","updatedAt") VALUES (1,'A','A',1,1,now());
      INSERT INTO "Cursante" (nombre,apellido,dni,"updatedAt") VALUES ('A','B','FICTICIO',now());
      INSERT INTO "CursanteAula" ("aulaId","cursanteId","updatedAt") VALUES (1,1,now());
      INSERT INTO "AulaSnapshotMensual" ("aulaId","fechaCorte",anio,mes,"totalInicial",activos,adeuda,baja,finalizado,"totalFoto","updatedAt")
        VALUES (1,now(),2026,1,1,1,0,0,0,1,now());
    `)
    await migrate(dirs[index])
    const old = (await db.query('SELECT * FROM "AulaSnapshotMensual"')).rows[0]
    assert.equal(old.origen, 'LEGADO')
    assert.equal(old.verificadas, null)
    await db.exec(`
      UPDATE "CursanteAula" SET estado='BAJA';
      UPDATE "CursanteAula" SET documentacion='VERIFICADA';
      UPDATE "CursanteAula" SET observaciones='Prueba';
    `)
    await db.exec(`
      BEGIN;
      DELETE FROM "CursanteAula";
      ROLLBACK;
    `)
    await assert.rejects(db.exec('DELETE FROM "Aula"'), {code: '23503'})
    await db.exec('DELETE FROM "CursanteAula"')
    await db.exec('INSERT INTO "CursanteAula" ("aulaId","cursanteId","updatedAt") VALUES (1,1,now())')
    const events = (await db.query('SELECT * FROM "HistorialEstadoCursante" ORDER BY id')).rows
    assert.deepEqual(events.map(e=>e.evento), ['BASE','CAMBIO','CAMBIO','DESVINCULACION','ALTA'])
    assert.equal(events[1].estadoAnterior,'ACTIVO')
    assert.equal(events[2].documentacion,'VERIFICADA')
    assert.equal(events[3].estado,null)
    const insert = tipo => db.query(`INSERT INTO "AulaSnapshotMensual"
      ("aulaId","fechaCorte",anio,mes,"totalInicial",activos,adeuda,baja,finalizado,"totalFoto","updatedAt",tipo)
      VALUES (1,now(),2026,1,1,1,0,0,0,1,now(),$1)`, [tipo])
    for (const tipo of ['INICIAL','FINAL','MANUAL']) await insert(tipo)
    await assert.rejects(insert('MENSUAL'), {code:'23505'})
    console.log('Migración, preservación, historial, rollback y restricciones OK')
  } finally {
    await db.close()
  }
}
run().catch(e => { console.error(e.message, e.code, e.detail); process.exitCode = 1 })
