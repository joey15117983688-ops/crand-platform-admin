// 编译为 HTTP 模式后在浏览器网络层模拟外部服务，项目未附带后端。
import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { seed } from '../src/mock/seed.js'
import { check } from '../src/api/check.js'
import { ops } from '../src/api/contract.js'
const openapi = JSON.parse(readFileSync(new URL('../../接口文档/openapi.json', import.meta.url), 'utf8'))
test('按 OpenAPI 校验真实 HTTP 路径、分页、版本、幂等、冲突与会话过期', async ({ page: p }) => {
  const data = seed(),
    writes = [],
    gets = [],
    errors = []
  await p.clock.install()
  let expired = false
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('**/api/platform/v1/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      pathname = url.pathname.slice('/api/platform/v1'.length)
    const path = Object.keys(openapi.paths).find((path) =>
      new RegExp('^' + path.replace('{id}', '[^/]+') + '$').test(pathname),
    )
    const operation = openapi.paths[path]?.[req.method().toLowerCase()]
    const send = (status, data = null, message = '成功') =>
      route.fulfill({
        status,
        json: { code: status === 200 ? 0 : status * 100 + 1, message, data, requestId: 'HTTP-TEST' },
      })
    if (expired) return send(401, null, '需要登录')
    if (!operation) {
      errors.push('未在接口文档中找到 ' + pathname)
      return send(404)
    }
    const id = operation.operationId
    if (id === 'session') return send(200, { id: 'A001', name: '测试人员', role: '平台管理员' })
    if (req.method() === 'GET') {
      gets.push(id)
      const page = Number(url.searchParams.get('page')),
        size = Number(url.searchParams.get('size'))
      if (!page || size !== 200) errors.push('分页参数缺失')
      const rows = data[id]
      return send(200, { total: rows.length, items: rows.slice((page - 1) * size, page * size) })
    }
    const body = req.postDataJSON()
    try {
      check(ops[id].body, body)
    } catch (e) {
      errors.push(e.message)
    }
    writes.push({ id, path: pathname, headers: req.headers(), body })
    if (writes.length === 1) return send(412, null, '旧版本，重新打开')
    Object.assign(data.orders[0], body, { version: 2 })
    return send(200, { id: 'EQ1007' })
  })
  await p.goto('/#/1-0/C1001')
  await expect(p.getByRole('heading', { name: '创宏台球俱乐部' })).toBeVisible()
  const edit = async () => {
    await p.getByRole('button', { name: '编辑订单' }).click()
    await p.getByPlaceholder('请输入销售人员姓名').fill('HTTP测试')
    await p.getByRole('button', { name: '保存订单' }).click()
  }
  await edit()
  await expect(p.getByText(/旧版本/)).toBeVisible()
  await p.getByRole('button', { name: '取消', exact: true }).click()
  await edit()
  await expect(p.locator('main')).toContainText('销售 · HTTP测试')
  expect(gets).toEqual(
    expect.arrayContaining(['clubs', 'users', 'orders', 'devices', 'feedback', 'activations']),
  )
  for (const w of writes) {
    expect(w.id).toEqual('ordersUpdate')
    expect(w.path).toEqual('/orders/EQ1007')
    expect(w.headers['if-match']).toBe('"1"')
    expect(w.headers['idempotency-key']).toHaveLength(36)
    expect(w.body.price).toEqual(68000)
  }
  expect(writes).toHaveLength(2)
  expect(await p.evaluate(() => localStorage.getItem('crand-admin-demo-v1'))).toBeNull()
  // 用户在小程序支付，当前打开的收款详情应在下一次轮询时自动刷新。
  await p.getByRole('button', { name: '收款记录（0）' }).click()
  await expect(p.getByRole('dialog')).toContainText('暂无收款')
  data.orders[0].payments.push({
    receipt: 'JF-HTTP-TEST',
    cents: 68000,
    date: data.orders[0].start,
    paidAt: data.orders[0].start + ' 12:36:00',
    method: '微信支付',
    breakdown: '首期租金',
  })
  data.orders[0].version++
  await p.clock.fastForward(31000)
  await expect(p.getByRole('dialog')).toContainText('JF-HTTP-TEST')
  await expect(p.locator('main')).toContainText('¥4,520.00')
  await p.getByRole('button', { name: '关闭', exact: true }).last().click()
  await expect(p.getByRole('dialog')).toHaveCount(0)
  expect(writes).toHaveLength(2)
  expired = true
  await p.getByRole('button', { name: '刷新列表' }).click()
  await expect(p.getByRole('button', { name: '登录平台' })).toBeVisible()
  expect(errors).toEqual([])
})

test('联调文档可以离线打开，检索字段、查阅接口与错误码', async ({ page: p }) => {
  const pages = Object.values(openapi.paths).flatMap((path) =>
    Object.values(path).map((operation) => operation.operationId),
  )
  const errors = []
  p.on('pageerror', (err) => errors.push(err.message))
  await p.goto(new URL('../../接口文档/index.html', import.meta.url).href)
  await expect(p.locator('nav a.op')).toHaveCount(pages.length)
  const missing = await p.evaluate(
    (ids) => ids.filter((id) => !document.getElementById('p-' + id)?.querySelector('h1')),
    pages,
  )
  expect(missing).toEqual([])
  await p.getByRole('searchbox').fill('payments[].receipt')
  await p.locator('nav .op:visible').click()
  await expect(p.getByRole('heading', { name: '查询设备订单' })).toBeVisible()
  await expect(p.getByRole('button', { name: '复制示例' })).toHaveCount(2)
  await expect(p.locator('article:visible pre').last()).toContainText('JF10060001')
  await p.getByRole('link', { name: '通用请求头、返回格式和错误码' }).click()
  await expect(p.getByRole('heading', { name: '通用请求头与约束' })).toBeInViewport()
  expect(errors).toEqual([])
})

import { menus } from '../src/navigation.js'
import { readsFor } from '../src/api/dependencies.js'
test('逐页核对 30 个页面的实际查询、跨页读取和上传素材后提交的字段', async ({ page: p }) => {
  const data = seed(),
    errors = [],
    calls = [],
    writes = []
  const handbook = readFileSync(new URL('../../接口文档/README.md', import.meta.url), 'utf8')
  data.matches = Array.from({ length: 201 }, (_, i) => ({
    ...data.matches[i % data.matches.length],
    id: 'AUDIT' + (i + 1),
  }))
  const media = { fileName: 'audit.png', mime: 'image/png', url: '/demo/hall.png' }
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('**/api/platform/v1/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname.slice('/api/platform/v1'.length)
    const op = openapi.paths[path === '/ads/AD1' ? '/ads/{id}' : path]?.[req.method().toLowerCase()]
    const send = (data) =>
      route.fulfill({ json: { code: 0, message: '成功', requestId: 'audit', data } })
    if (!op) {
      errors.push(path)
      return route.abort()
    }
    const id = op.operationId
    if (id === 'session') return send({ id: 'A001', name: '联调', role: '平台管理员' })
    if (req.method() === 'GET') {
      const page = Number(url.searchParams.get('page')),
        size = Number(url.searchParams.get('size')),
        rows = data[id]
      if (!rows || size !== 200 || page < 1) errors.push(req.url())
      calls.push([id, page])
      return send({ items: rows.slice((page - 1) * size, page * size), total: rows.length })
    }
    if (!req.headers()['idempotency-key']) errors.push('幂等键缺失')
    writes.push(id)
    if (id === 'upload') {
      const content = req.postDataBuffer()?.toString('latin1') || ''
      if (
        !req.headers()['content-type']?.startsWith('multipart/form-data; boundary=') ||
        !content.includes('name="file"; filename="audit.png"') ||
        !content.includes('Content-Type: image/png')
      )
        errors.push('素材格式异常')
      check(ops.upload.out, media)
      return send(media)
    }
    if (id === 'adsUpdate') {
      const body = req.postDataJSON()
      check(ops.adsUpdate.body, body)
      if (!Object.entries(media).every(([k, v]) => body[k] === v) || req.headers()['if-match'] !== '"1"')
        errors.push('广告未正确引用上传结果或记录版本')
      Object.assign(data.ads[0], body, { version: 2 })
      return send({ id: 'AD1' })
    }
    errors.push(id)
    return route.abort()
  })
  const targets = menus.flatMap(([group, , , tabs]) =>
    Object.keys(tabs).map((key) => [key, key === '1-2' ? 'users' : group]),
  )
  targets.push(['1-0/C1001', 'clubs'])
  for (const [key, group] of targets) {
    calls.length = 0
    const target = key.includes('/') ? '1-0/:id' : key
    const row = handbook.split('\n').find((s) => s.includes('`#/' + target + '`'))
    const expected = readsFor(group).sort()
    for (const k of expected) expect(row).toContain('`' + ops[k].path + '`')
    await p.goto('/#/' + key)
    await p.locator('main[aria-busy=false] h1').first().waitFor()
    await expect
      .poll(() => [...new Set(calls.map(([k]) => k))].sort(), { message: key })
      .toEqual(expected)
    await expect(p.locator('main')).toHaveAttribute('aria-busy', 'false')
    if (expected.includes('matches'))
      expect(calls.filter(([k]) => k === 'matches')).toEqual([
        ['matches', 1],
        ['matches', 2],
      ])
    if (key === '4-0') {
      await p.locator('main .search input').fill('AUDIT201')
      await expect(p.locator('main tbody')).toContainText('AUDIT201')
    }
    if (key === '8-0') {
      await p.getByRole('button', { name: '编辑', exact: true }).first().click()
      const form = p.getByRole('dialog')
      await form.locator('input[type=file]').setInputFiles({
        name: media.fileName,
        mimeType: media.mime,
        buffer: readFileSync(new URL('../public/demo/hall.png', import.meta.url)),
      })
      await expect(form).toContainText('audit.png')
      await form.getByRole('button', { name: '保存修改' }).click()
      await expect(form).toHaveCount(0)
      expect(writes).toEqual(['upload', 'adsUpdate'])
    }
  }
  expect(errors).toEqual([])
})
