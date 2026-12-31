import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc.js'
dayjs.extend(utc)
// 接口中的日历日期统一使用北京时间，浏览器所在地区不影响到期判断。
export const now = () => dayjs.utc().utcOffset(8).format('YYYY-MM-DD HH:mm:ss')
export const today = () => now().slice(0, 10)
export const money = (value) =>
  value == null
    ? '—'
    : '¥' + (value / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export function cents(value, label = '金额') {
  const s = String(value).trim()
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(s))
    throw Error(label + '须为非负金额，整数部分最多 9 位，最多两位小数')
  return Math.round(Number(s) * 100)
}
export const pct = (value) => (value == null ? '未设置' : value / 100 + '%')
export const split = (amount, rate) =>
  rate == null ? null : Number((BigInt(amount) * BigInt(rate) + 5000n) / 10000n)
export const cycles = { 月付: 1, 季付: 3, 年付: 12 }
export const month = (date, n) => dayjs(date).add(n, 'month').format('YYYY-MM-DD')
export function leaseEnd(o) {
  if (o.kind === '买断') return ''
  const end = dayjs(o.start).add(o.months, 'month')
  return end.subtract(end.date() === dayjs(o.start).date() ? 1 : 0, 'day').format('YYYY-MM-DD')
}
export function checkOrder(o, old) {
  if (!o.sales?.trim()) throw Error('请填写销售人员')
  if (o.kind === '租赁') {
    if (
      !Number.isInteger(o.months) ||
      o.months > 1200 ||
      o.months < (old?.months === 12 ? 12 : 24) ||
      !cycles[o.cycle]
    )
      throw Error('租期至少为 24 个月，最长 1200 个月')
    if (dayjs(o.start).add(o.months, 'month').year() > 9999) throw Error('租期结束时间超出范围')
  } else if (o.months || o.cycle || o.deposit) throw Error('买断不包含租期、押金或付款周期')
  if (o.pricing === 'unit' && (o.price % o.quantity || o.deposit % o.quantity))
    throw Error('单台金额必须精确到分')
  if (!Number.isSafeInteger(o.price * (o.months || 1) + o.deposit)) throw Error('整单金额超出范围')
}
// 月租按实际覆盖月数收取，最后一期不足一个周期按剩余月数算。押金和首期同日到期。
export function balance(o, asOf = today()) {
  const rent = o.kind === '租赁',
    step = cycles[o.cycle] || 1
  const paid = o.payments.reduce((sum, p) => sum + p.cents, 0)
  let credit = paid,
    total = 0,
    due = 0,
    overdue = 0,
    complete = 0
  const bills = []
  for (let i = 0; i < (o.months || 1); i += step) {
    const date = month(o.start, i),
      gross = (i ? 0 : o.deposit) + o.price * (rent ? Math.min(step, o.months - i) : 1)
    const left = Math.max(0, gross - credit)
    total += gross
    credit = Math.max(0, credit - gross)
    if (!left) complete++
    if (date <= asOf) due += left
    if (date < asOf) overdue += left
    bills.push({
      date,
      gross,
      left,
      paid: gross - left,
      days: left ? Math.max(0, dayjs(asOf).diff(date, 'day')) : 0,
      label: rent
        ? (i === 0 && o.deposit ? '押金及' : '') + '第 ' + (bills.length + 1) + ' 期租金'
        : '买断款',
    })
  }
  const unpaid = bills.filter((b) => b.left),
    next = unpaid.find((b) => b.date > asOf),
    remaining = total - paid
  const state = !remaining
    ? '已付清'
    : overdue
      ? '已逾期'
      : due
        ? '待付款'
        : complete
          ? '本期已付清'
          : '未到期'
  return { bills, unpaid, next, due, overdue, total, paid, remaining, state, complete, end: leaseEnd(o) }
}
export const mask = (s) => s?.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2') || '—'
export const sum = (rows, key) => rows.reduce((n, row) => n + row[key], 0)
export function clubInfo(db, c, asOf = today()) {
  const orders = db.orders.filter((o) => o.clubId === c.id).map((o) => ({ ...o, ...balance(o, asOf) }))
  const devices = db.devices.filter((d) => d.clubId === c.id),
    managers = db.users.filter((u) => u.clubId === c.id)
  const receipts = orders
    .flatMap((o) => o.payments.map((p) => ({ ...p, orderId: o.id })))
    .sort((a, b) => (b.paidAt || b.date).localeCompare(a.paidAt || a.date))
  const quota = sum(orders, 'quantity'),
    assigned = devices.length,
    active = devices.filter((d) => d.activatedAt).length
  return {
    ...c,
    orders,
    devices,
    managers,
    receipts,
    quota,
    assigned,
    active,
    pending: assigned - active,
    disabled: devices.filter((d) => d.disabled).length,
    free: Math.max(0, quota - assigned),
    excess: Math.max(0, assigned - quota),
    due: sum(orders, 'due'),
    overdue: sum(orders, 'overdue'),
    paid: sum(orders, 'paid'),
  }
}
