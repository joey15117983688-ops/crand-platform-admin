import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { check } from '../src/api/check.js'
import { resources, ops, ack } from '../src/api/contract.js'
import { seed } from '../src/mock/seed.js'
import { transaction } from '../src/mock/transactions.js'
const api = JSON.parse(readFileSync(new URL('../../接口文档/openapi.json', import.meta.url), 'utf8'))
const specs = Object.entries(api.paths).flatMap(([path, verbs]) =>
  Object.entries(verbs).map(([method, s]) => [
    s.operationId,
    { path, method: method.toUpperCase(), ...s },
  ]),
)
const docs = Object.fromEntries(specs)
test('OpenAPI 覆盖全部客户端操作，资源、请求体和请求头与源码逐项一致', () => {
  assert.equal(specs.length, Object.keys(ops).length)
  assert.deepEqual(Object.keys(docs).sort(), Object.keys(ops).sort())
  for (const [key, op] of Object.entries(ops)) {
    const spec = docs[key]
    assert.equal(spec.method, op.method, key)
    assert.equal(spec.path, op.path, key)
    const headers = spec.parameters.filter((p) => p.in === 'header' && p.required).map((p) => p.name)
    assert.equal(headers.includes('If-Match'), op.method !== 'GET' && op.path.includes('{id}'), key)
    assert.equal(headers.includes('Idempotency-Key'), op.method !== 'GET', key)
    if (op.body)
      assert.deepEqual(
        Object.values(spec.requestBody.content)[0].schema,
        JSON.parse(JSON.stringify(op.body)),
        key,
      )
    if (op.collection) {
      assert.deepEqual(
        spec.parameters.map((p) => p.name),
        ['page', 'size'],
        key,
      )
      const result = spec.responses[200].content['application/json']
      const ref = result.schema.properties.data.properties.items.items.$ref.split('/').pop()
      assert.deepEqual(
        api.components.schemas[ref],
        JSON.parse(JSON.stringify(resources[key].shape)),
        key,
      )
      for (const row of result.example.data.items) check(resources[key].shape, row)
    }
  }
})
test('逐项执行文档中的业务写请求示例，并按接口定义检查变更后的所有记录', () => {
  const errors = []
  for (const [key, op] of Object.entries(ops)) {
    if (!op.target) continue
    const spec = docs[key]
    const read = (name) => spec.parameters.find((p) => p.name === name)?.example
    const id = read('id')
    const db = { ...seed(), tickets: {} }
    // 这些场景要求预先存在外部事件或授权。每个示例都有自己的初始快照。
    if (key === 'seen')
      db.activations = structuredClone(
        docs.activations.responses[200].content['application/json'].example.data.items,
      )
    if (key === 'revoke') db.users[0].clubId = 'C1001'
    if (key === 'reconcile') db.shares[0].questions = []
    if (key === 'online') db.services[1].status = '离线'
    try {
      const result = transaction(
        db,
        key,
        structuredClone(spec.requestBody.content['application/json'].example),
        id,
        Number(JSON.parse(read('If-Match') || '0')),
      )
      check(ack, result)
      if (id) assert.equal(result.id, id)
      else assert.ok(db[op.target].some((r) => r.id === result.id || r.batch === result.id))
      for (const [name, res] of Object.entries(resources))
        for (const record of db[name]) check(res.shape, record)
    } catch (e) {
      errors.push(key + ' · ' + e.message)
    }
  }
  assert.deepEqual(errors, [])
})
