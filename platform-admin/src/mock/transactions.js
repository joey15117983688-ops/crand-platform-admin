import { now, today } from '../domain/billing.js'
import { requireThat as ensure, validate } from '../api/check.js'
import { ops } from '../api/contract.js'
import { device } from './seed.js'
const uid = () => crypto.randomUUID()
const init = (id = uid()) => ({ id, version: 1 })
const bump = (r, data) => Object.assign(r, data, { version: r.version + 1 })
const next = (rs, prefix, base = 1000) =>
  prefix + (rs.reduce((n, r) => Math.max(n, Number(r.id.slice(prefix.length)) || 0), base) + 1)
function addManager(db, clubId, { name, phone }) {
  ensure(!db.clubs.some((c) => c.phone === phone), '负责人已拥有管理权限，请填写其他管理员')
  let u = db.users.find((u) => u.phone === phone)
  if (!u) {
    u = {
      ...init(next([...db.users, ...db.players], 'P')),
      name,
      phone,
      source: '平台添加',
      clubId: '',
      status: '正常',
      reason: '',
    }
    db.users.unshift(u)
  }
  ensure(u.name === name && u.status === '正常' && !u.clubId, '管理员姓名不匹配、账号受限或已有授权')
  bump(u, { clubId })
  return u
}
function assign(db, club, { ids, confirmRelease }) {
  const limit = db.orders.filter((o) => o.clubId === club.id).reduce((n, o) => n + o.quantity, 0)
  const selected = new Set(ids)
  ensure(limit > 0, '请先新建订单')
  ensure(ids.length === selected.size && ids.length <= limit, '设备重复或超过订单台数')
  const owned = db.devices.filter((d) => d.clubId === club.id)
  const removed = owned.filter((d) => !selected.has(d.id))
  const requested = db.devices.filter((d) => selected.has(d.id))
  ensure(
    requested.length === ids.length && requested.every((d) => !d.clubId || d.clubId === club.id),
    '设备归属已更新，请重新选择',
  )
  ensure(confirmRelease || !removed.some((d) => d.activatedAt), '请确认移出已激活设备')
  const added = requested.filter((d) => !d.clubId)
  ensure(added.length + removed.length > 0, '请先选择或调整分配设备')
  for (const d of removed) {
    delete db.tickets[d.id]
    bump(d, {
      ...device(d.id, d.batch),
      version: d.version,
      binding: d.binding + 1,
      labelHistory: d.issued || d.activatedAt || d.labelHistory ? '需换新码' : '',
    })
    for (const a of db.alerts.filter((a) => a.source === d.id && a.status !== '已恢复'))
      bump(a, { status: '已恢复' })
  }
  for (const d of added) bump(d, { clubId: club.id, binding: d.binding + 1 })
  // 仅预置的 TEST 样机演示部分激活。正式台账收到小程序激活事件才更新。
  const demo = requested.filter((d) => d.batch === 'TEST')
  let n = demo.length < 2 ? 0 : Math.ceil(demo.length / 2) - demo.filter((d) => d.activatedAt).length
  for (const d of demo) {
    if (n <= 0 || d.issued || d.disabled || d.activatedAt || d.labelHistory === '需换新码') continue
    n--
    bump(d, {
      activatedAt: now(),
      operator: '样机演示',
      labelHistory: '已使用',
      network: '在线',
      heartbeat: now(),
    })
    db.activations.unshift({
      ...init(),
      clubId: club.id,
      deviceId: d.id,
      time: d.activatedAt,
      operator: d.operator,
      read: false,
    })
  }
  bump(club, {})
}
function syncReport(db, r) {
  const d = db.devices.find((d) => d.id === r.deviceId)
  ensure(d && d.binding === r.binding, '设备已重新分配，不能更改旧报表')
  if (!d.clubId) return
  if (db.reports.some((v) => v.deviceId === d.id && v.binding === d.binding && v.date > r.date)) return
  for (const a of db.alerts.filter(
    (a) => a.source === d.id && ['视觉', '存储'].includes(a.type) && a.status !== '已恢复',
  ))
    bump(a, { status: '已恢复' })
  if (r.status === '预警')
    for (const [type, reason] of [
      ['视觉', r.vision],
      ['存储', r.storage],
    ]) {
      if (reason !== '正常')
        db.alerts.unshift({
          ...init(),
          source: d.id,
          clubId: d.clubId,
          type,
          reason,
          time: now(),
          status: '待处理',
        })
    }
}
function send(db, delivery, action = '补发') {
  const d = db.devices.find((d) => d.id === delivery.deviceId)
  const reason =
    d?.clubId !== delivery.clubId
      ? '设备已移出原球房'
      : d.network !== '在线'
        ? '主机离线或尚未连接'
        : d.disabled
          ? '设备已停用'
          : ''
  const result = reason ? '同步失败' : '已同步'
  delivery.attempts.push({ time: now(), action, reason, result })
  bump(delivery, { status: result })
}
function saveForm(db, key, b, old) {
  const { target } = ops[key],
    list = db[target],
    row = { ...(old || init()), ...b }
  const unique = (...fields) =>
    ensure(
      !list.some((x) => x.id !== row.id && fields.every((f) => row[f] === x[f])),
      '相同记录已存在，请核对后重试',
    )
  const club = db.clubs.find((c) => c.id === row.clubId)
  if (row.clubId) ensure(club, '球房不存在')
  if (['clubs', 'ads', 'packages', 'categories'].includes(target)) unique('name')
  switch (target) {
    case 'clubs':
      if (!old) row.id = next(list, 'C')
      ensure(!db.users.some((u) => u.phone === row.phone && u.clubId), '联系电话已绑定管理员')
      delete row.managers
      for (const bill of db.shares.filter(
        (v) => v.clubId === row.id && ['待分润', '待对账'].includes(v.status),
      )) {
        bump(
          bill,
          bill.custom
            ? { base: row.rate }
            : { base: row.rate, rate: row.rate, status: row.rate == null ? '待分润' : '待对账' },
        )
      }
      break
    case 'orders':
      if (!old) {
        row.id = next(list, 'EQ')
        row.payments = []
      } else ensure(old.clubId === row.clubId, '订单不能转移球房')
      bump(club, {})
      break
    case 'reports': {
      const d = db.devices.find((d) => d.id === b.deviceId)
      ensure(d, '请选择已登记设备')
      if (old)
        ensure(
          old.deviceId === d.id && old.binding === d.binding && old.date === b.date,
          '历史报表不可改设备或日期',
        )
      row.binding = d.binding
      unique('deviceId', 'date', 'binding')
      row.status =
        old?.status === '已复检' && Object.keys(b).every((k) => b[k] === old[k])
          ? '已复检'
          : b.vision === '正常' && b.storage === '正常'
            ? '已通过'
            : '预警'
      syncReport(db, row)
      break
    }
    case 'notifications':
      unique('condition', 'channel', 'recipient')
      row.status ??= '已停用'
      break
    case 'categories': {
      const rest = list.filter((x) => x.id !== row.id).sort((a, b) => a.sort - b.sort)
      ensure(row.sort <= rest.length + 1, '显示顺序超出范围')
      rest.splice(row.sort - 1, 0, row)
      rest.forEach((entry, i) => {
        if (entry.sort !== i + 1) bump(entry, { sort: i + 1 })
      })
      row.status ??= '已启用'
      break
    }
    case 'notices':
      unique('title', 'audience')
      row.actor ??= '沈欣'
      if (!old || Object.keys(b).some((k) => b[k] !== old[k])) row.status = '草稿'
      break
    case 'annual':
      unique('year', 'scope', 'metric')
      row.status ??= '草稿'
      break
    case 'packages':
      row.status ??= '草稿'
      break
    case 'ads': {
      ensure(
        row.clubIds.every((id) => db.clubs.some((c) => c.id === id)) &&
          new Set(row.clubIds).size === row.clubIds.length,
        '投放球房不存在或重复',
      )
      row.status = '投放中'
      const previous = db.deliveries.filter((d) => d.adId === row.id)
      db.deliveries = db.deliveries.filter((d) => d.adId !== row.id)
      for (const d of db.devices.filter((d) => row.clubIds.includes(d.clubId))) {
        const delivery = previous.find((x) => x.deviceId === d.id && x.clubId === d.clubId) || {
          ...init(),
          deviceId: d.id,
          clubId: d.clubId,
          adId: row.id,
          attempts: [],
        }
        send(db, delivery, old?.status === '投放中' ? '更新投放' : '首次同步')
        db.deliveries.unshift(delivery)
      }
      break
    }
    case 'venues':
      unique('clubId')
      row.status ??= '草稿'
      break
    case 'invites': {
      if (old && ['host', 'guest', 'clubId', 'time'].every((k) => old[k] === b[k])) break
      const venue = db.venues.find((v) => v.clubId === row.clubId && v.status === '已发布')
      ensure(venue, '请选择已发布的球房')
      const t = b.time.slice(-5),
        { open, close } = venue
      ensure(open < close ? t >= open && t < close : t >= open || t < close, '该时间不在营业时段内')
      ensure(
        !list.some(
          (x) =>
            x !== old &&
            x.clubId === b.clubId &&
            x.time === b.time &&
            [x.host, x.guest].every((id) => id === b.host || id === b.guest),
        ),
        '同场约球已存在',
      )
      for (const u of [b.host, b.guest])
        ensure(
          [old?.host, old?.guest].includes(u) ||
            !db.users.some((v) => v.id === u && v.status === '已限制'),
          '不可选择受限制用户',
        )
      break
    }
  }
  if (old) bump(old, row)
  else list.unshift(row)
  if (target === 'clubs' && !old)
    for (const m of b.managers) {
      const u = addManager(db, row.id, m)
      db.logs.unshift({
        ...init(),
        target: 'users',
        targetId: u.id,
        time: now(),
        actor: '沈欣',
        action: '授权管理球房',
        note: row.name,
      })
    }
  return row.id
}
// 操作在独立副本上运行，通过全部业务校验后才写入本地存储。
export function transaction(db, key, b = {}, id, version) {
  const { target, title, path } = ops[key]
  const rows = db[target]
  const r = rows.find((row) => row.id === id)
  if (path.includes('{id}')) ensure(r && r.version === version, '记录已变化，请关闭弹窗刷新后重试')
  validate(key, b, r)
  let log = b.note || b.reply || ''
  if (target === 'categories' && (b.enabled === false || b.status === '已停用'))
    ensure(
      rows.some((x) => x.id !== id && x.status === '已启用'),
      '请至少保留一个可选的纠错项',
    )
  if (key.endsWith('Create') || key.endsWith('Update')) id = saveForm(db, key, b, r)
  else if (key.endsWith('Publish'))
    bump(r, { status: b.published ? '已发布' : target === 'venues' ? '已取消' : '已下架' })
  else if (key.endsWith('Toggle')) bump(r, { status: b.enabled ? '已启用' : '已停用' })
  else
    switch (key) {
      case 'manager':
        db.logs.unshift({
          ...init(),
          target: 'users',
          targetId: addManager(db, id, b).id,
          time: now(),
          actor: '沈欣',
          action: '授权管理球房',
          note: r.name,
        })
        bump(r, {})
        break
      case 'assign':
        assign(db, r, b)
        log = b.ids.length + ' 台'
        break
      case 'memo':
        bump(r, {})
        break
      case 'grant':
        ensure(!r.clubId && db.clubs.some((c) => c.id === b.clubId), '授权冲突或球房不存在')
        addManager(db, b.clubId, r)
        log = b.clubId
        break
      case 'revoke':
        ensure(r.clubId === b.clubId, '授权已变更')
        bump(r, { clubId: '' })
        log = b.clubId
        break
      case 'restrict':
      case 'restore':
        ensure((r.status === '正常') === (key === 'restrict'), '账号状态已变更')
        bump(r, {
          status: key === 'restrict' ? '已限制' : '正常',
          reason: key === 'restrict' ? b.note : '',
        })
        break
      case 'register': {
        const ids = new Set(db.devices.map((d) => d.id.toUpperCase()))
        id = uid()
        const devices = b.ids.map((sn) => {
          ensure(!ids.has(sn.toUpperCase()), '设备编号重复 · ' + sn)
          ids.add(sn.toUpperCase())
          return device(sn, id)
        })
        db.devices.unshift(...devices)
        log = devices.length + ' 台'
        break
      }
      case 'issue':
        ensure(!r.activatedAt && !r.issued && !r.disabled, '该设备不可签发')
        db.tickets[id] = 'S8-DEMO-' + uid()
        bump(r, { issued: true, labelHistory: '' })
        break
      case 'disable':
        ensure(r.clubId, '尚未分配球房')
        bump(r, b)
        log = b.disabled ? '停用' : '启用'
        break
      case 'seen':
        bump(r, { read: true })
        break
      case 'saveRules':
      case 'saveRetention':
        bump(r, b)
        break
      case 'resolve':
        ensure(r.status === '待处理', '已处理')
        bump(r, { ...b, status: '已处理', resolvedAt: now(), reply: b.result, sentAt: now() })
        break
      case 'review':
        ensure(r.status === '待复核', '已复核')
        bump(r, { ...b, status: '已复核' })
        break
      case 'recheck': {
        ensure(
          r.status === '预警' &&
            db.devices.some((d) => d.id === r.deviceId && d.binding === r.binding) &&
            !rows.some((x) => x.deviceId === r.deviceId && x.binding === r.binding && x.date > r.date),
          '仅当前分配的最新预警可复检',
        )
        log = b.result + ' · ' + b.note
        if (b.result === '仍有异常') {
          bump(r, {})
          break
        }
        bump(r, { status: '已复检' })
        if (r.date < today())
          rows.unshift({ ...r, ...init(), date: today(), vision: '正常', storage: '正常', freeMb: 0 })
        syncReport(
          db,
          rows.find((x) => x.deviceId === r.deviceId && x.binding === r.binding && x.date === today()),
        )
        break
      }
      case 'handle':
        ensure(r.status !== '已恢复', '告警已恢复')
        bump(r, { status: '处理中' })
        break
      case 'recover': {
        ensure(!['视觉', '存储'].includes(r.type), '请到检测报表完成复检')
        const src = (r.type === '服务' ? db.services : db.devices).find(
          (x) => x.id === r.source && (r.type === '服务' || x.clubId === r.clubId),
        )
        ensure(src && r.status !== '已恢复', '来源不存在或已恢复')
        bump(src, { [r.type === '服务' ? 'status' : 'network']: '在线', heartbeat: now() })
        bump(r, { status: '已恢复' })
        break
      }
      case 'online': {
        ensure(r.status !== '在线', '服务已恢复')
        bump(r, { status: '在线', heartbeat: now() })
        for (const a of db.alerts.filter(
          (a) => a.source === id && a.type === '服务' && a.status !== '已恢复',
        ))
          bump(a, { status: '已恢复' })
        break
      }
      case 'off':
        bump(r, { status: '已下架' })
        break
      case 'retry':
        ensure(
          r.status === '同步失败' &&
            db.ads.some((a) => a.id === r.adId && a.status === '投放中' && a.end > now()),
          '该记录不可补发',
        )
        send(db, r)
        log = r.status
        break
      case 'verify':
        ensure(r.status === '待核对', '订单不可核对')
        bump(r, { status: '已核对' })
        break
      case 'refund': {
        const order = db.purchases.find((x) => x.id === r.purchaseId)
        ensure(
          order &&
            r.status === '待审核' &&
            ['已支付', '已核对'].includes(order.status) &&
            r.cents === order.cents,
          '请核对关联订单及金额',
        )
        if (b.approved) bump(order, { status: '已退款' })
        bump(r, { status: b.approved ? '已退款' : '已驳回', note: b.note })
        break
      }
      case 'answer': {
        const q = r.questions.find((x) => !x.reply)
        ensure(q, '没有待回复异议')
        q.reply = b.reply
        q.repliedAt = now()
        bump(r, {})
        break
      }
      case 'adjust':
        ensure(['待分润', '待对账'].includes(r.status), '本期比例已锁定')
        bump(r, { rate: b.rate, custom: b.rate !== r.base, status: '待对账' })
        log = b.rate / 100 + '%'
        break
      case 'reconcile':
        ensure(
          r.status === '待对账' && r.rate != null && !r.questions.some((x) => !x.reply),
          '请先设置比例并回复异议',
        )
        bump(r, { status: '已核对' })
        break
      case 'settle':
        ensure(
          r.status === '已核对' &&
            r.rate != null &&
            b.date <= today() &&
            b.date.slice(0, 7) > r.period &&
            b.date >= r.confirmed,
          '到账日期须晚于账期，且不早于确认日、不晚于今天',
        )
        bump(r, { status: '已结算', settled: b.date })
        log = b.date
        break
      case 'reply':
        ensure(r.status === '待回复', '已回复')
        bump(r, { reply: b.reply, status: '已回复' })
        break
      default:
        throw Error('暂不支持此操作')
    }
  db.logs.unshift({
    ...init(),
    target,
    targetId: id,
    action: title,
    time: now(),
    actor: '沈欣',
    note: log,
  })
  return { id }
}
