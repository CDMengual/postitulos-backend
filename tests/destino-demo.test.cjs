const {test} = require('node:test')
const assert = require('node:assert/strict')
require('ts-node/register/transpile-only')
const {destinoDemoValido} = require('../src/jobs/destinoDemo')

test('La tarea de demo solo acepta el pooler del proyecto elegido con SSL', () => {
  const url = 'postgresql://cierres.demo:ficticia@aws-0-region.pooler.supabase.com:5432/postgres?sslmode=require'
  assert.equal(destinoDemoValido(url, 'demo'), true)
  assert.equal(destinoDemoValido(url, 'otro'), false)
  assert.equal(destinoDemoValido(url, undefined), false)
  for (const invalid of [undefined, 'malformada', url.replace('5432','6543'),
    url.replace('require','disable'), url.replace('.com:', '.com.example:'),
    url + '&sslmode=disable', url + '&host=otro']) {
    assert.equal(destinoDemoValido(invalid, 'demo'), false)
  }
})
