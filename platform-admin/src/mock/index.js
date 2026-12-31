import { seed } from './seed.js'
import { transaction } from './transactions.js'
import { ops } from '../api/contract.js'
import { now } from '../domain/billing.js'
export const storeKey = 'crand-admin-demo-v1'
export function reset() {
  const db = { ...seed(), tickets: {} }
  localStorage.setItem(storeKey, JSON.stringify(db))
  return db
}
let initialFeedback
function read() {
  const db = JSON.parse(localStorage.getItem(storeKey)) || reset()
  // 兼容升级前的演示数据，只补齐预置反馈缺失的证据，保留已经处理的状态和内容。
  if (db.feedback.some((r) => !r.shotClips)) {
    initialFeedback ??= seed().feedback
    db.feedback = db.feedback.map((r) =>
      r.shotClips ? r : { ...initialFeedback.find((x) => x.id === r.id), ...r },
    )
  }
  for (const d of db.devices) {
    d.inspectionReady ??= !!d.activatedAt && d.binding === 1 && !d.batch
    d.labelHistory ??= d.activatedAt ? '历史激活' : d.binding > 1 ? '需换新码' : ''
  }
  for (const ad of db.ads) if (ad.end <= now() && ad.status === '投放中') ad.status = '已过期'
  return db
}
export async function call(key, { id, version, body, page, size }) {
  if (key === 'session') return { id: 'A001', name: '沈欣', role: '平台管理员' }
  if (key === 'logout') return { id: 'A001' }
  if (key === 'label') {
    const db = read()
    const device = db.devices.find((d) => d.id === id)
    const payload = device?.issued && !device.disabled && !device.activatedAt && db.tickets[id]
    if (!payload) throw Error('未签发或盒贴已失效')
    return {
      payload,
      code: payload.replace('S8-DEMO-', '').replaceAll('-', '').slice(0, 12).toUpperCase(),
    }
  }
  if (key === 'upload') {
    const file = body.get('file'),
      ref = 'mock:' + crypto.randomUUID()
    await blobStore(ref, file)
    return { url: ref, fileName: file.name, mime: file.type }
  }
  if (ops[key].collection) {
    const rows = read()[key]
    return { items: rows.slice((page - 1) * size, page * size), total: rows.length }
  }
  const commit = () => {
    const db = read()
    const result = transaction(db, key, body, id, version)
    localStorage.setItem(storeKey, JSON.stringify(db))
    return result
  }
  return navigator.locks ? navigator.locks.request(storeKey, commit) : commit()
}
export function blobStore(key, file) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('crand-platform-files', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('media')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const tx = req.result.transaction('media', file ? 'readwrite' : 'readonly'),
        store = tx.objectStore('media')
      const op = file ? store.put(file, key) : store.get(key)
      tx.oncomplete = () => {
        req.result.close()
        resolve(op.result)
      }
      tx.onabort = () => reject(tx.error)
    }
  })
}
