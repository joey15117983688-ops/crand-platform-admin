import dayjs from 'dayjs'
import { ops } from './contract.js'
import { checkOrder, now, today } from '../domain/billing.js'
export function check(schema, value, label = schema.description) {
  if (value === null && schema.nullable) return
  const error = (msg) => {
    throw Error(label.split(/[，。]/)[0] + msg)
  }
  if (value == null) error('不能为空')
  if (schema.enum && !schema.enum.includes(value)) error('选项无效')
  switch (schema.type) {
    case 'integer':
      if (!Number.isSafeInteger(value) || value < schema.minimum || value > schema.maximum)
        error('须为 ' + schema.minimum + ' 至 ' + schema.maximum + ' 的整数')
      break
    case 'string':
      if (typeof value !== 'string' || value.trim().length < schema.minLength) error('不能为空')
      if (value.length > schema.maxLength) error('最多 ' + schema.maxLength + ' 个字符')
      if (schema.pattern && !new RegExp(schema.pattern).test(value)) error('格式错误')
      if (schema.format === 'date' && dayjs(value).format('YYYY-MM-DD') !== value) error('日期无效')
      break
    case 'boolean':
      if (typeof value !== 'boolean') error('必须为布尔值')
      break
    case 'array':
      if (!Array.isArray(value) || value.length < schema.minItems || value.length > schema.maxItems)
        error('数量须在 ' + schema.minItems + ' 至 ' + schema.maxItems + ' 之间')
      for (const item of value) check(schema.items, item)
      break
    case 'object':
      for (const [k, s] of Object.entries(schema.properties)) check(s, value[k])
      for (const k in value) if (!Object.hasOwn(schema.properties, k)) error('不支持字段 ' + k)
      break
  }
}
export function requireThat(condition, message) {
  if (!condition) throw Error(message)
}
export function validate(key, b, old) {
  const { target, body } = ops[key]
  check(body, b)
  if (!/Create$|Update$/.test(key)) return
  switch (target) {
    case 'orders':
      checkOrder(b, old)
      if (old?.payments.length)
        requireThat(
          Object.keys(b).every((k) => k === 'sales' || b[k] === old[k]),
          '已收款的订单只能修改销售人员',
        )
      break
    case 'reports':
      requireThat(b.date <= today(), '检测日期不能晚于今天')
      break
    case 'annual':
      requireThat(b.year <= Number(today().slice(0, 4)), '年份不能晚于今年')
      break
    case 'venues':
      requireThat(
        [b.open, b.close].every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) && b.open !== b.close,
        '请填写有效且不同的起止时间',
      )
      break
    case 'ads':
      requireThat(
        dayjs(b.end).format('YYYY-MM-DD HH:mm') === b.end && b.end > now(),
        '下架时间须晚于当前时间',
      )
      break
    case 'invites':
      requireThat(b.host !== b.guest, '发起人和约球对象不能为同一人')
      requireThat(dayjs(b.time).format('YYYY-MM-DD HH:mm') === b.time, '请选择有效的开始时间')
      break
  }
}
