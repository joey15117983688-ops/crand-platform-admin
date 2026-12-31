import { readsFor } from './api/dependencies.js'
import { shallowReactive, ref, shallowRef } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { resources } from './api/contract.js'
import { demo, request, all } from './api/client.js'
import { validate } from './api/check.js'
import { today, now } from './domain/billing.js'
export const db = shallowReactive(Object.fromEntries(Object.keys(resources).map((k) => [k, []])))
export const session = shallowRef(null),
  loading = ref(false),
  problem = ref(''),
  busy = ref(false),
  asOf = ref(today())
export const find = (key, id) => db[key].find((r) => r.id === id)
export const clubName = (id) => find('clubs', id)?.name || id || '未分配球房'
export const person = (id) => find('players', id)?.name || find('users', id)?.name || id || '—'
export const region = (c) => [...new Set([c.province, c.city, c.district])].join('')
export const listOptions = (key, field = 'name') =>
  db[key].map((r) => ({ value: r.id, label: r[field] }))
export const errorText = (e) =>
  e.name === 'QuotaExceededError'
    ? '本地演示存储空间不足'
    : e.message === 'Failed to fetch'
      ? '无法连接接口服务，请检查网络和接口地址'
      : e.message
export async function confirm(text, title = '请确认') {
  return ElMessageBox.confirm(text, title, {
    confirmButtonText: '确认',
    cancelButtonText: '取消',
    type: 'warning',
  })
    .then(() => true)
    .catch(() => false)
}
let area = 'home',
  iteration = 0
export async function refresh(group = area, silent = false, extra = []) {
  if (!session.value) return
  area = group
  const seq = ++iteration
  if (!silent) loading.value = true
  try {
    const keys = [...new Set(readsFor(group).concat(extra))]
    const result = await Promise.all(keys.map(all))
    if (seq !== iteration) return
    keys.forEach((k, i) => {
      db[k] = result[i]
    })
    asOf.value = today()
    problem.value = ''
  } catch (e) {
    if (seq === iteration) problem.value = errorText(e)
  } finally {
    if (seq === iteration) loading.value = false
  }
}
export async function commit(key, body = {}, row, message = '保存成功') {
  if (busy.value) throw Error('正在提交，请稍候')
  const payload = key === 'upload' ? body : JSON.parse(JSON.stringify(body))
  if (key !== 'upload') validate(key, payload, row)
  busy.value = true
  try {
    const result = await request(key, { body: payload, id: row?.id, version: row?.version })
    if (key !== 'upload') {
      await refresh(area, true)
      if (message) ElMessage.success(message)
    }
    return result
  } catch (e) {
    if ([409, 412].includes(e.status)) await refresh(area, true)
    throw e
  } finally {
    busy.value = false
  }
}
export async function perform(key, body, row, message) {
  try {
    return await commit(key, body, row, message)
  } catch (e) {
    ElMessage.error(errorText(e))
  }
}
export async function login() {
  try {
    session.value = await request('session')
    sessionStorage.removeItem('crand-signed-out')
    problem.value = ''
  } catch (e) {
    problem.value = errorText(e)
  }
}
export function clear() {
  iteration++
  loading.value = false
  session.value = null
  sessionStorage.setItem('crand-signed-out', '1')
  for (const k of Object.keys(db)) db[k] = []
}
window.addEventListener('session-expired', clear)
window.addEventListener('storage', (e) => {
  if (demo && e.key === 'crand-admin-demo-v1') refresh(area, true)
})
setInterval(() => {
  if (
    !document.hidden &&
    !loading.value &&
    !busy.value &&
    (!demo || asOf.value !== today() || db.ads.some((a) => a.status === '投放中' && a.end <= now()))
  )
    refresh(area, true)
}, 30000)
