const { test } = require('node:test')
const assert = require('node:assert/strict')
require('ts-node/register/transpile-only')
const prisma = require('../src/prisma/client')
const { parseFormulario, evaluarReglas, escribirFormulario } = require('../src/modules/formularios/editor')
const { validarRespuestas } = require('../src/modules/public/respuestas')
const campos = [
  ...['dni','nombre','apellido'].map(id=>({id,label:id,type:'text'})),
  {id:'preg_1',label:'¿Cumple?',type:'boolean',excluyente:true},
  {id:'preg_2',label:'Experiencia',type:'select',multiple:true,prioritario:true,options:['Uno','Dos']},
]
const draft = { nombre:'Prueba', campos, updatedAt:new Date().toISOString() }

test('Se validan los campos, tipos, identificadores y opciones antes de guardar', () => {
  for (const extra of [campos[0],{id:'preg_3',label:'Archivo',type:'file'},
    {...campos[4],id:'preg_3',options:[' Uno','uno']},{id:'__proto__',label:'X',type:'text'}]) {
    assert.throws(()=>parseFormulario({...draft,campos:[...campos,extra]}))
  }
  assert.throws(()=>parseFormulario({...draft,campos:campos.slice(1)}))
  assert.throws(()=>parseFormulario({}))
})

test('El requisito excluyente y el puntaje se evalúan sobre respuestas validadas y sin duplicados',async()=>{
  const {campos:fields}=parseFormulario(draft)
  const run=async datosFormulario=>evaluarReglas(fields,await validarRespuestas(fields,{
    dni:'12345678',nombre:'Demo',apellido:'Prueba',email:'demo@example.org',celular:'1234',
    dniAdjuntoUrl:'dni.pdf',tituloAdjuntoUrl:'titulo.pdf',datosFormulario:{distritoId:7,...datosFormulario},
  },{distrito:{findUnique:async()=>({id:7,regionId:2})}}))
  await assert.rejects(run({}),/obligatorio/)
  await assert.rejects(run({preg_1:true,preg_2:['Inventada']}))
  assert.equal((await run({preg_1:false})).estado,'RECHAZADA')
  assert.equal((await run({preg_1:true,preg_2:['Uno','Dos','Uno']})).prioridad,2)
  assert.equal(evaluarReglas(campos,{}),null)
})

test('Las copias no heredan cohortes y la edición y eliminación protegen las inscripciones',async t=>{
  let vinculadas = [{id:3}]
  let respuestas = true
  const tx = {
    $queryRaw: async strings=>strings[0].includes('"Formulario"')?[{updatedAt:new Date(draft.updatedAt)}]:vinculadas,
    inscripto:{findFirst:async()=>respuestas?{id:9}:null},
    formulario:{create:async q=>q.data,update:async q=>q.data,delete:async q=>q.where},
  }
  const original = prisma.default
  prisma.default = { $transaction: async fn=>fn(tx) }
  t.after(()=>{ prisma.default = original })
  const copia=await escribirFormulario(null,{...draft,cohortes:vinculadas})
  assert.equal(copia.cohortes,undefined)
  await assert.rejects(escribirFormulario(2,draft),{statusCode:409})
  respuestas=false
  await assert.rejects(escribirFormulario(2),{statusCode:409})
  await assert.rejects(escribirFormulario(2,{...draft,updatedAt:'viejo'}),{statusCode:409})
  assert.equal((await escribirFormulario(2,draft)).nombre,draft.nombre)
  vinculadas=[]
  assert.equal((await escribirFormulario(2)).id,2)
})

test('La base siempre se completa y no admite cambios por formulario',()=>{
  const { BASE_CAMPOS_COMUNES }=require('../src/modules/formularios/base')
  const intento = [...campos,{id:'dni_adjunto',type:'text',label:'Otro',required:false},
    {id:'nivel_desempenio',type:'number',required:true}]
  const saved=parseFormulario({...draft,campos:intento}).campos
  assert.equal(saved.length,12)
  assert.deepEqual(saved.slice(0,10),BASE_CAMPOS_COMUNES.map(c=>c.id==='dni'?{...c,reglas:'formulario'}:c))
  assert.deepEqual(saved.slice(10).map(c=>c.id),['preg_1','preg_2'])
  assert.deepEqual(parseFormulario({...draft,campos:saved}).campos,saved)
})
