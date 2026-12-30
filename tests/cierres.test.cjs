const {test} = require('node:test')
const assert = require('node:assert/strict')
require('ts-node/register/transpile-only')
const { inicioDia, finDia, plan, periodo, serieMensual } = require('../src/modules/cierres/calendario')
const { reconstruir } = require('../src/modules/cierres/conteo')
const { capturar } = require('../src/modules/cierres/cierres.service')
const { aulaSchema } = require('../src/modules/aulas/aula.schema')
const date = s => new Date(s)

test('El cierre espera hasta finalizar el último día de Buenos Aires, incluso en año bisiesto', () => {
  const inicio = inicioDia(date('2024-02-01'))
  assert.equal(inicio.toISOString(), '2024-02-01T03:00:00.000Z')
  assert.equal(plan(inicio,null,date('2024-03-01T02:59:00Z')).length,1)
  const puntos = plan(inicio,null,date('2024-03-01T03:05:00Z'))
  assert.equal(puntos[1].fechaCorte.toISOString(),'2024-03-01T02:59:59.999Z')
  assert.deepEqual(periodo(puntos[1].fechaCorte),{anio:2024,mes:2})
  assert.deepEqual(periodo(finDia(date('2025-12-31'))),{anio:2025,mes:12})
})

test('Meses faltantes, fin anticipado y cohorte sin fecha', () => {
  const now = date('2026-06-01')
  const fin = finDia(date('2026-02-10'))
  assert.deepEqual(plan(inicioDia(date('2025-12-20')),fin,now).map(p=>p.tipo),
    ['INICIAL','MENSUAL','MENSUAL','FINAL'])
  assert.deepEqual(plan(null,null,now),[])
  assert.deepEqual(plan(date('2027-01-01'),null,now),[])
})

test('La serie cuenta una vez cada aula y prioriza el cierre final', () => {
  const rows = ['MENSUAL','INICIAL','FINAL','MANUAL'].map(tipo=>({aulaId:1,anio:2025,mes:10,tipo}))
  rows.push({...rows[0],aulaId:2})
  assert.deepEqual(serieMensual(rows),[rows[2],rows[4]])
})

test('Reconstrucción al corte conserva estados previos, documentación, altas y desvinculaciones', () => {
  const inicio = date('2025-01-01')
  const eventos = [
    [1,1,'BASE','ACTIVO','PENDIENTE'], [2,2,'ALTA','ADEUDA','NO_CORRESPONDE'],
    [3,1,'CAMBIO','BAJA','VERIFICADA'], [4,2,'DESVINCULACION',null,null],
    [5,1,'CAMBIO','FINALIZADO','VERIFICADA'],
  ].map(([n,matriculaId,evento,estado,documentacion])=>({
    fecha:date('2025-01-0'+n), matriculaId,evento,estado,documentacion,
  }))
  const fotos = reconstruir(eventos, eventos.map(e=>({fechaCorte:e.fecha,tipo:'MANUAL'})), inicio)
  assert.deepEqual(fotos.map(f=>f.totalFoto),[1,2,2,1,1])
  assert.deepEqual(fotos.map(f=>f.incorporaciones),[0,1,1,1,1])
  assert.equal(fotos[0].pendientes,1)
  assert.equal(fotos[1].noCorresponde,1)
  assert.equal(fotos[2].baja,1)
  assert.equal(fotos[4].finalizado,1)
  for (const f of fotos) assert.equal(f.verificadas+f.pendientes+f.noCorresponde,f.totalFoto)
})

function setup() {
  const aula={id:7,historialDesde:date('2024-12-01'),snapshotsMensuales:[]}
  const cohorte={estado:'ACTIVA',fechaInicio:date('2025-01-01'),fechaFin:date('2025-02-28'),aulas:[aula]}
  const tx={
    $queryRaw:async()=>[],
    cohorte:{findUnique:async()=>cohorte},
    historialEstadoCursante:{findMany:async()=>[
      {fecha:date('2024-12-10'),evento:'BASE',matriculaId:1,estado:'ACTIVO',documentacion:'VERIFICADA'},
      {fecha:date('2025-02-05'),evento:'CAMBIO',matriculaId:1,estado:'BAJA',documentacion:'VERIFICADA'},
    ]},
    aulaSnapshotMensual:{createManyAndReturn:async({data})=>{aula.snapshotsMensuales.push(...data);return data}},
  }
  return {tx,aula,cohorte}
}

test('Reintentar no sobrescribe meses anteriores ni duplica finales',async()=>{
  const {tx}=setup()
  const rows=await capturar(tx,1)
  assert.deepEqual(rows.map(r=>r.tipo),['INICIAL','MENSUAL','MENSUAL','FINAL'])
  assert.deepEqual(rows.map(r=>r.baja),[0,0,1,1])
  assert.ok(rows.every(r=>r.tardio && r.totalInicial===1))
  assert.deepEqual(await capturar(tx,1),[])
  await assert.rejects(capturar(tx,1,{tipo:'MENSUAL',usuarioId:3,fechaCorte:date('2025-02-01')}),{statusCode:409})
})

test('El inicio sin fecha requiere intervención manual y registra al responsable',async()=>{
  const {tx,cohorte}=setup()
  cohorte.fechaInicio=cohorte.fechaFin=null
  assert.deepEqual(await capturar(tx,1),[])
  const [row]=await capturar(tx,1,{tipo:'INICIAL',usuarioId:5})
  assert.equal(row.usuarioId,5)
  assert.equal(row.origen,'ADMIN')
  assert.deepEqual(await capturar(tx,1),[])
  assert.throws(()=>aulaSchema.parseSnapshotByCohorte({cohorteId:1,tipo:'OTRO'}))
})

test('No inventa meses previos a la migración y distingue la base parcial',async()=>{
  const {tx,aula}=setup()
  aula.historialDesde=date('2025-02-10')
  const rows=await capturar(tx,1)
  assert.ok(rows.every(r=>r.mes===2 && r.baseParcial))
  await assert.rejects(capturar(tx,1,{tipo:'MENSUAL',usuarioId:3,fechaCorte:date('2025-01-01')}),{statusCode:400})
})
