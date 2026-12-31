import fs from 'node:fs/promises'
import path from 'node:path'
import { marked } from 'marked'

// 所有页面在生成期渲染。交给联调人员的 HTML 可以直接在本地浏览器打开。
export async function buildReference({ out, sections, parts, file, useCases, version }) {
  const read = (name) => fs.readFile(path.join(out, name), 'utf8')
  const md = (source) =>
    marked
      .parse(source)
      .replaceAll('href="README.md#common"', 'href="#common"')
      .replaceAll('href="README.md"', 'href="#guide"')
      .replaceAll('href="规则键表.md"', 'href="#keys"')
      .replaceAll('href="index.html"', 'href="#guide"')
      .replaceAll('<table>', '<div class="scroll"><table>')
      .replaceAll('</table>', '</table></div>')
  const anchor = ({ key, title, method, path: route }) =>
    `<a href="#${key}" class="op"><span class="method ${method}">${method}</span><span>${title}<code>${route}</code></span></a>`
  const nav = [],
    articles = []
  const add = (key, content) => articles.push(`<article id="p-${key}" hidden>${content}</article>`)
  const source = (await read('README.md')).split('## 接口索引')[0].replace(/^\[打开离线检索页\].*$/m, '')
  let guide = md(source),
    keys = md(await read('规则键表.md'))
  for (const [index, items] of parts.entries()) {
    const title = sections[index]
    const chapter = 'chapter' + index
    const from = 'href="' + file(index) + '"',
      to = 'href="#' + chapter + '"'
    guide = guide.replaceAll(from, to)
    keys = keys.replaceAll(from, to)
    const links = items.map(anchor).join('')
    nav.push(
      `<details><summary>${title}<small>${items.length}</small></summary><div>${links}</div></details>`,
    )
    add(chapter, `<h1>${title}</h1>${md(useCases[index])}<div class="collection">${links}</div>`)
    for (const item of items) {
      const intro = `<a class="crumb" href="#${chapter}">${title}</a>　/　<code>${item.key}</code>`
      const content = md(item.body)
        .replace('<a id="' + item.key + '"></a>', '')
        .replace('href="#top"', 'href="#' + chapter + '"')
        .replace('<h2>', '<h1>')
        .replace('</h2>', '</h1>')
        .replace(
          '<p><code>' + item.method + ' ' + item.path + '</code>',
          '<p class="route"><span class="method ' +
            item.method +
            '">' +
            item.method +
            '</span> <code>' +
            item.path +
            '</code>',
        )
      add(item.key, intro + content)
    }
  }
  add('guide', guide)
  add('keys', keys)
  const template = await fs.readFile(new URL('./reference.html', import.meta.url), 'utf8')
  const html = template
    .replace('@@NAV@@', () => nav.join('\n'))
    .replace('@@PAGES@@', () => articles.join('\n'))
    .replaceAll('@@COUNT@@', parts.flat().length)
    .replaceAll('@@VERSION@@', version)
  await fs.writeFile(path.join(out, 'index.html'), html)
}
