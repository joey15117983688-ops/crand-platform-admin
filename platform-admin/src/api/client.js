import { endpoint, ops } from './contract.js'
export const demo = (import.meta.env.VITE_DATA_MODE || 'mock') === 'mock'
export const root = (import.meta.env.VITE_API_BASE || '/api/platform/v1').replace(/\/$/, '')
export async function previewAsset(url) {
  if (demo && url?.startsWith('mock:')) return (await import('../mock/index.js')).blobStore(url)
  return url
}
export async function request(key, args = {}) {
  if (demo) return (await import('../mock/index.js')).call(key, args)
  const op = ops[key],
    headers = { Accept: 'application/json' }
  const upload = key === 'upload'
  if (op.method !== 'GET') {
    headers['Idempotency-Key'] = args.requestId || crypto.randomUUID()
    if (!upload) headers['Content-Type'] = 'application/json'
    if (op.path.includes('{id}')) headers['If-Match'] = '"' + args.version + '"'
  }
  const url =
    root +
    endpoint(op, args.id) +
    (op.collection ? '?' + new URLSearchParams({ page: args.page, size: args.size }) : '')
  const response = await fetch(url, {
    method: op.method,
    headers,
    credentials: 'include',
    cache: 'no-store',
    signal: AbortSignal.timeout(upload ? 90000 : 20000),
    body: upload ? args.body : JSON.stringify(args.body),
  })
  if (response.status === 401) window.dispatchEvent(new Event('session-expired'))
  const parsed = await response.json().catch(() => null)
  if (!response.ok || parsed?.code !== 0 || !parsed?.data) {
    const error = new Error(
      (parsed?.message || '服务响应异常 · HTTP ' + response.status) +
        (parsed?.requestId ? '（' + parsed.requestId + '）' : ''),
    )
    error.status = response.status
    throw error
  }
  return parsed.data
}
export async function all(key) {
  const rows = [],
    size = 200
  for (let page = 1; ; page++) {
    const { items, total } = await request(key, { page, size })
    if (!Array.isArray(items) || !Number.isInteger(total) || (!items.length && total > rows.length))
      throw Error('分页响应格式异常 · ' + key)
    rows.push(...items)
    if (rows.length >= total) return rows
  }
}
