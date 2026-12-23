const {test} = require('node:test')
const assert = require('node:assert/strict')
require('ts-node/register/transpile-only')
const client = require('../src/prisma/client')
const { institutoService } = require('../src/modules/institutos/instituto.service')
const { userSchema } = require('../src/modules/users/user.schema')
const { filtroReferente, permiteInstituto, institutoDeAula } = require('../src/modules/institutos/vinculos')
const { inscriptoService } = require('../src/modules/inscriptos/inscripto.service')
const { aulaSchema } = require('../src/modules/aulas/aula.schema')

test('Tandil: asociar un segundo instituto y quitar solo el primero',async t=>{
  const user={id:5,activo:true,institutoId:10,institutosAdicionales:[]}
  const instituto = ({where})=>({id:where.id,nombre:'Tandil',distritoId:1,usuarios:[],
    referentesAdicionales:user.institutosAdicionales.some(i=>i.id===where.id)?[user]:[]})
  const tx = {
    instituto:{findUnique:instituto,update:instituto,findUniqueOrThrow:instituto},
    user:{
      findMany:async()=>[user],findUnique:async()=>user,
      update:async ({data})=>{
        user.institutoId=data.institutoId
        user.institutosAdicionales=data.institutosAdicionales.set
        assert.equal(data.sessionVersion.increment,1)
      },
    },
    $transaction:async fn=>fn(tx),
  }
  const original=client.default
  client.default=tx
  t.after(()=>{client.default=original})
  const result=await institutoService.update(20,{agregarReferentes:[5,5]})
  assert.equal(result.referentes.length,1)
  assert.equal((await institutoService.getById(20,false)).referentes,undefined)
  const filtro=await inscriptoService.resolveInstitutoFilterForUser({id:5,rol:'REFERENTE'})
  assert.deepEqual(filtro,{in:[10,20]})
  assert.equal(permiteInstituto(filtro,20),true)
  assert.equal(permiteInstituto(filtro,30),false)
  assert.equal(permiteInstituto(filtro,null),false)
  assert.equal(filtroReferente(user,20),20)
  assert.throws(()=>filtroReferente(user,30),{statusCode:403})
  assert.throws(()=>institutoDeAula(user),{statusCode:400})
  assert.equal(institutoDeAula(user,20),20)
  await institutoService.update(10,{quitarReferentes:[5]})
  assert.equal(institutoDeAula(user),20)
  assert.throws(()=>institutoDeAula(user,10),{statusCode:403})
  await institutoService.update(20,{quitarReferentes:[5]})
  assert.throws(()=>filtroReferente(user),{statusCode:403})
})

test('El alta y edición de referentes aceptan varios institutos sin duplicar',()=>{
  const alta=userSchema.parseCreate({rol:'REFERENTE',password:'demo-test',institutoIds:[10,20,10]})
  assert.equal(alta.institutoId,10)
  assert.deepEqual(alta.institutosAdicionales,{connect:[{id:20}]})
  const {payload}=userSchema.parseUpdate({id:'5'},{rol:'REFERENTE',institutoIds:[]})
  assert.equal(payload.institutoId,null)
  assert.deepEqual(payload.institutosAdicionales,{set:[]})
  assert.throws(()=>userSchema.parseUpdate({id:'5'},{rol:'REFERENTE',institutoIds:[-1]}))
  const distribucion=[10,20].map(institutoId=>({institutoId,referenteId:5,cantidad:1}))
  assert.deepEqual(aulaSchema.parseCreateMany({cohorteId:1,total:2,distribucion},{id:1,rol:'ADMIN'}).distribucion,distribucion)
})
