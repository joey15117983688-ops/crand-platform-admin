import test from 'node:test'
import assert from 'node:assert/strict'
import { month, balance, leaseEnd, cents, split, clubInfo } from '../src/domain/billing.js'
import { seed } from '../src/mock/seed.js'
import { transaction } from '../src/mock/transactions.js'
import { ops, example, resources } from '../src/api/contract.js'
import { check } from '../src/api/check.js'
import { serialRange } from '../src/domain/serial.js'
import { inspection } from '../src/domain/inspection.js'
import { rows, preset, toggle } from '../src/domain/rules.js'
const fresh = () => ({ ...seed(), tickets: {} })
const mutate = (db, key, row, payload = {}) => transaction(db, key, payload, row?.id, row?.version)
const order = { ...example(ops.ordersCreate.body), payments: [], start: '2024-01-31' }
test('短月、闰日和部分收款按原起租日推算', () => {
  assert.equal(month(order.start, 1), '2024-02-29')
  assert.equal(month(order.start, 2), '2024-03-31')
  assert.equal(leaseEnd(order), '2026-01-30')
  const before = balance(order, '2024-01-30')
  assert.equal(before.total, 3636000)
  assert.equal(before.due, 0)
  assert.equal(before.next.left, 1014000)
  const b = balance({ ...order, payments: [{ cents: 901000 }] }, '2024-02-29')
  assert.equal(b.overdue, 113000)
  assert.equal(b.due, 227000)
  assert.equal(b.next.date, '2024-03-31')
  assert.equal(b.complete, 0)
})
test('季付尾期、年付与买断不重复计费', () => {
  const q = balance({ ...order, cycle: '季付', months: 25 }, '2026-01-31')
  assert.equal(q.bills.length, 9)
  assert.equal(q.bills[8].gross, 114000)
  assert.equal(balance({ ...order, cycle: '年付' }, '2024-01-31').due, 2268000)
  assert.equal(balance({ ...order, cycle: '', kind: '买断', months: 0, deposit: 0 }).bills.length, 1)
})
test('金额、精度、空值和分润取整', () => {
  for (const s of ['-1', '', '1e2', '1.234', '9999999999', 'NaN']) assert.throws(() => cents(s))
  assert.equal(cents('29.95'), 2995)
  assert.equal(cents(0), 0)
  assert.equal(split(221140, 5000), 110570)
  assert.equal(split(1, 5000), 1)
  assert.equal(split(22, null), null)
})
test('球房管理员必填，按手机复用，限制/恢复，撤销授权保留账号', () => {
  const db = fresh(),
    form = example(ops.clubsCreate.body)
  assert.throws(() => mutate(db, 'clubsCreate', null, { ...form, managers: [] }))
  const u = db.users[0]
  const { id } = mutate(db, 'clubsCreate', null, {
    ...form,
    managers: [{ name: u.name, phone: u.phone }],
  })
  assert.equal(u.clubId, id)
  assert.equal(db.users.length, 3)
  const stale = { ...u }
  mutate(db, 'restrict', u, { note: '测试' })
  assert.throws(() => mutate(db, 'restore', stale, { note: '过期' }), /记录已变化/)
  mutate(db, 'restore', u, { note: '完成' })
  mutate(db, 'revoke', u, { clubId: id })
  assert.equal(u.clubId, '')
  assert.equal(db.users.length, 3)
})
test('无订单、超额、部分分配、停用与移出激活样机', () => {
  const db = fresh(),
    c = db.clubs.at(-1),
    ids = db.devices.slice(-4).map((d) => d.id)
  const assign = (a, confirmRelease = false) => mutate(db, 'assign', c, { ids: a, confirmRelease })
  assert.throws(() => assign(ids), /先新建/)
  mutate(db, 'ordersCreate', null, { ...example(ops.ordersCreate.body), clubId: c.id })
  assert.throws(() => assign(ids), /超过/)
  assign(ids.slice(0, 3))
  assert.equal(clubInfo(db, c).active, 2)
  const d = db.devices.at(-4)
  mutate(db, 'disable', d, { disabled: true })
  assert.equal(clubInfo(db, c).free, 0)
  assert.throws(() => assign([]), /确认移出/)
  assign([], true)
  assert.equal(clubInfo(db, c).free, 3)
  assert(!d.activatedAt && !d.disabled && !d.clubId)
})
test('多订单分开统计，收款后条款锁定，外部支付回执去向正确', () => {
  const db = fresh(),
    c = db.clubs[0],
    o = db.orders[0]
  assert.equal(clubInfo(db, c).orders.length, 2)
  assert.equal(clubInfo(db, c).quota, 3)
  assert.equal(clubInfo(db, c).due, 68000)
  const second = JSON.stringify(db.orders[1])
  o.payments.push({
    receipt: 'JF123',
    date: o.start,
    paidAt: o.start + ' 12:00:00',
    cents: 68000,
    method: '微信支付',
    breakdown: '租金',
  })
  assert.equal(clubInfo(db, c).due, 0)
  assert.equal(clubInfo(db, c).paid, 452000)
  assert.equal(second, JSON.stringify(db.orders[1]))
  const { payments, id, version, ...body } = o
  assert.throws(() => mutate(db, 'ordersUpdate', o, { ...body, price: 123 }))
  mutate(db, 'ordersUpdate', o, { ...body, sales: '调整销售' })
  assert.equal(o.sales, '调整销售')
})
test('批量编号前缀补零、重复校验与逐台签发', () => {
  const db = fresh()
  assert.deepEqual(serialRange('S8-01到03', ''), ['S8-01', 'S8-02', 'S8-03'])
  for (const a of [
    ['10', '01'],
    ['X-01', 'Y-06'],
    ['1', '10001'],
  ])
    assert.equal(typeof serialRange(...a), 'string')
  assert.throws(() => mutate(db, 'register', null, { ids: ['AA', 'aa'] }))
  mutate(db, 'register', null, { ids: ['01', '02'] })
  const d = db.devices[0]
  mutate(db, 'issue', d)
  assert(db.tickets['01'])
  assert(!db.tickets['02'])
  assert.throws(() => mutate(db, 'issue', d))
})
test('预警复检、历史分配隔离和服务状态联动', () => {
  const db = fresh(),
    d = db.devices[1]
  assert.equal(inspection(db, d).status, '预警')
  assert.equal(inspection(db, { ...d, binding: 2 }).status, '正常')
  mutate(db, 'recheck', db.reports[1], { result: '全部正常', note: '正常' })
  assert.equal(inspection(db, d).status, '正常')
  assert.equal(db.alerts[1].status, '已恢复')
  mutate(db, 'recover', db.alerts[0], { note: '确认上线' })
  assert.equal(db.devices[2].network, '在线')
})
test('启停规则时级联与互斥', () => {
  const mode = { ...preset[2] }
  const set = (id, value) =>
    toggle(
      mode,
      rows.find((x) => x.id === id),
      value,
    )
  set('blue', true)
  assert(mode.shootEnd && mode.shoot)
  set('shoot', false)
  assert(!mode.blue)
  set('aggregate', true)
  set('series', true)
  assert(!mode.aggregate)
})
test('异常退款、分润异议和确认锁定', () => {
  const db = fresh(),
    r = db.refunds[0],
    b = db.shares[0]
  mutate(db, 'refund', r, { approved: true, note: '核实' })
  assert.equal(db.purchases[1].status, '已退款')
  assert.throws(() => mutate(db, 'refund', r, { approved: true, note: '重复' }))
  mutate(db, 'adjust', b, { rate: 5000 })
  assert.throws(() => mutate(db, 'reconcile', b, { note: '未回复' }))
  mutate(db, 'answer', b, { reply: '已处理' })
  mutate(db, 'reconcile', b, { note: '金额正确' })
  assert.throws(() => mutate(db, 'adjust', b, { rate: 1000 }))
})
test('约球跨夜、重复、受限账号', () => {
  const db = fresh(),
    input = example(ops.invitesCreate.body)
  input.time = '2027-01-01 01:59'
  mutate(db, 'invitesCreate', null, input)
  assert.throws(() =>
    mutate(db, 'invitesCreate', null, { ...input, host: input.guest, guest: input.host }),
  )
  assert.throws(() => mutate(db, 'invitesCreate', null, { ...input, time: '2027-01-01 02:00' }))
  assert.throws(() => mutate(db, 'invitesCreate', null, { ...input, host: 'P1028' }))
})
test('所有资源非空样例、写入示例和返回结构', () => {
  const db = fresh()
  for (const [k, r] of Object.entries(resources)) for (const row of db[k]) check(r.shape, row)
  for (const [k, op] of Object.entries(ops))
    if (op.body && k !== 'upload') check(op.body, example(op.body))
})

test('移出设备使已发盒贴失效，重新分配后不能用演示激活绕过换码', () => {
  const db = fresh(),
    c = db.clubs.at(-1),
    d = db.devices.at(-2),
    alt = db.devices.at(-1)
  mutate(db, 'ordersCreate', null, { ...example(ops.ordersCreate.body), clubId: c.id })
  mutate(db, 'issue', d)
  const first = db.tickets[d.id]
  assert.ok(first)
  const bind = (ids) => mutate(db, 'assign', c, { ids, confirmRelease: false })
  bind([d.id])
  assert.equal(db.tickets[d.id], first)
  bind([])
  assert.equal(db.tickets[d.id], undefined)
  assert.equal(d.issued, false)
  assert.equal(d.labelHistory, '需换新码')
  bind([d.id, alt.id])
  assert.equal(d.activatedAt, '')
  assert.ok(alt.activatedAt)
  assert.equal(alt.inspectionReady, false)
  mutate(db, 'issue', d)
  assert.ok(db.tickets[d.id])
  assert.notEqual(db.tickets[d.id], first)
  assert.throws(() => mutate(db, 'issue', d), /不可签发/)
})
test('纠错项启停和编辑都不能停掉最后一项', () => {
  const db = fresh(),
    last = db.categories.at(-1)
  for (const r of db.categories.slice(0, -1))
    mutate(db, 'categoriesToggle', r, { enabled: false, note: '' })
  assert.throws(() => mutate(db, 'categoriesToggle', last, { enabled: false, note: '' }), /保留一个/)
  const { name, sort, description } = last
  assert.throws(
    () => mutate(db, 'categoriesUpdate', last, { name, sort, description, status: '已停用' }),
    /保留一个/,
  )
  assert.equal(last.status, '已启用')
})
