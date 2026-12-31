// 用独立浏览器上下文读取同一工作区的两套页面。仅导出清单与截图，不覆盖原型。
import { chromium } from '@playwright/test'
import { menus } from '../src/navigation.js'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
const output = process.env.AUDIT_DIR || path.join(tmpdir(), 'crand-platform-compare')
const web = process.env.AUDIT_URL || 'http://127.0.0.1:5186/'
const original = new URL('../../../原型图/自动记分/平台端后台/index.html', import.meta.url).href
const routes = [...menus.flatMap((m) => Object.keys(m[3])), '1-0/C1001']
const b = await chromium.launch({ channel: 'chrome', headless: true })
const errors = []
await mkdir(output, { recursive: true })
try {
  const result = {}
  for (const [kind, root] of [
    ['prototype', original + '#'],
    ['vue', web + '#/'],
  ]) {
    const p = await b.newPage({ locale: 'zh-CN', viewport: { width: 1440, height: 960 } })
    p.on('pageerror', (e) => errors.push(p.url() + ' ' + e.message))
    p.setDefaultTimeout(5500)
    for (const k of routes) {
      await p.goto(root + k)
      if (kind === 'prototype')
        await p.waitForFunction(
          (hash) =>
            window.location.hash === '#' + hash &&
            document.querySelector('main h1') &&
            key === hash.split('/')[0],
          k,
        )
      else {
        await p.locator('main[aria-busy=false] h1').first().waitFor()
      }
      await p.waitForTimeout(170)
      const summary = await p.locator('main').evaluate((main) => {
        const unique = (els) => [
          ...new Set(
            [...els]
              .filter((el) => el.offsetWidth)
              .map((el) => el.innerText.trim().replace(/\s+/g, ' ')),
          ),
        ]
        return {
          title: main.querySelector('h1')?.textContent,
          headings: unique(main.querySelectorAll('h2,h3')),
          actions: unique(main.querySelectorAll('button,a:not([href^="#"])')).filter(
            (v) => v.length < 21 && !/^S8-|^\d+$/.test(v),
          ),
          columns: unique(main.querySelectorAll('th')),
          search: [...main.querySelectorAll('input,select')]
            .slice(0, 6)
            .map((el) => el.placeholder || el.getAttribute('aria-label') || el.options?.[0]?.text || '')
            .filter(Boolean),
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          text: main.innerText,
        }
      })
      ;(result[k] ??= {})[kind] = summary
      if (process.env.AUDIT_SHOTS !== '0')
        await p.screenshot({
          fullPage: true,
          animations: 'disabled',
          path: path.join(output, kind + '-' + k.replace('/', '-') + '.png'),
        })
    }
    await p.close()
  }
  await writeFile(path.join(output, 'inventory.json'), JSON.stringify(result, null, 2))
  if (process.env.AUDIT_SHOTS !== '0') {
    const pages = menus.flatMap(([, title, , tabs]) =>
      Object.entries(tabs).flatMap(([key, label]) => {
        const entries = [[key, title + ' · ' + label]]
        if (key === '1-0') entries.push(['1-0/C1001', title + ' · 球房详情'])
        return entries
      }),
    )
    const template = await readFile(new URL('./comparison.html', import.meta.url), 'utf8')
    await writeFile(
      path.join(output, 'index.html'),
      template.replace('__PAGES__', JSON.stringify(pages)),
    )
  }
  const wide = routes.filter((k) => result[k].vue.overflow > 0)
  if (wide.length) errors.push('页面超宽 ' + wide.join('、'))
  console.log('对照完成', routes.length, '个页面', output)
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await b.close()
}
