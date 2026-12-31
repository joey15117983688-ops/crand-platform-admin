import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import SwaggerParser from '@apidevtools/swagger-parser'
import Ajv from 'ajv'
import { buildReference } from './reference.mjs'
import {
  ops,
  sections,
  resources,
  object,
  num,
  str,
  ack,
  example,
  endpoint,
} from '../src/api/contract.js'
import { menus } from '../src/navigation.js'
import { readsFor } from '../src/api/dependencies.js'
import { seed } from '../src/mock/seed.js'
import { rows, preset } from '../src/domain/rules.js'
import { check } from '../src/api/check.js'
const out = fileURLToPath(new URL('../../接口文档/', import.meta.url))
await fs.mkdir(out, { recursive: true })
const samples = seed()
samples.logs = [
  {
    id: 'L001',
    version: 1,
    target: 'users',
    targetId: 'P1026',
    actor: '沈欣',
    action: '添加备注',
    time: '2026-12-31 12:00:00',
    note: '已回访',
  },
]
samples.activations = [
  {
    id: 'ACT1',
    version: 1,
    clubId: 'C1001',
    deviceId: 'S8-260101',
    operator: '周明',
    read: false,
    time: '2026-12-31 12:00:00',
  },
]
const base = '/api/platform/v1'
const json = (obj) => JSON.stringify(obj, null, 2)
const block = (text, lang = 'json') => '```' + lang + '\n' + text + '\n```\n'
const pad = (i) => String(i).padStart(2, '0')
const file = (i) => pad(i) + '-' + sections[i] + '.md'
const codes = {
  400: '格式、日期或必填字段错误',
  401: '会话失效，请重新登录',
  403: '没有该权限',
  404: '记录不存在',
  409: '业务冲突，检查同名、状态、设备归属和数量限制',
  412: '记录版本已变化，刷新后重新确认',
  413: '上传文件过大',
  422: '字段校验未通过',
  429: '请求过于频繁',
  500: '服务内部错误',
}
const requestId = str('服务端请求标识，排查时提供给接口方', 'req-20261231001')
const response = (shape) =>
  object({
    code: num('业务码，0 成功', 0, 0, 0),
    message: str('响应说明，成功可为空', '成功', 300, 0),
    requestId,
    data: shape,
  })
const fail = object({
  code: num('非零业务错误码', 41201, 1),
  message: str('可展示的错误信息', '记录版本已变化，请刷新后重试', 300),
  requestId,
  data: { type: 'object', nullable: true, description: '出错时固定为 null', example: null },
})
const api = {
  openapi: '3.0.3',
  info: {
    title: '创宏 S8 平台管理后台 · 联调契约',
    version: '1.1.0',
    description: 'Vue 前端使用的拟定 HTTP 契约。服务地址、登录方式与字段需由服务端确认。',
  },
  servers: [{ url: base }],
  security: [{ sessionCookie: [] }],
  tags: sections.map((name) => ({ name })),
  paths: {},
  components: {
    securitySchemes: {
      sessionCookie: {
        type: 'apiKey',
        in: 'cookie',
        name: 's8_session',
        description: '由登录服务设置，前端使用 credentials include',
      },
    },
    schemas: { Error: fail, Ack: ack },
    responses: {},
  },
}
for (const [code, description] of Object.entries(codes))
  api.components.responses['E' + code] = {
    description,
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/Error' },
        example: {
          code: Number(code) * 100 + 1,
          message: description,
          requestId: requestId.example,
          data: null,
        },
      },
    },
  }
const upper = (s) => s[0].toUpperCase() + s.slice(1)
const ref = (s) => ({ $ref: '#/components/schemas/' + s })
const ajv = new Ajv({ strict: false, validateFormats: false })
function verify(shape, obj, label) {
  const valid = ajv.compile(shape)
  if (!valid(obj)) throw Error(label + ' · ' + json(valid.errors.slice(0, 4)))
  check(shape, obj)
}
for (const [key, r] of Object.entries(resources)) {
  for (const item of samples[key]) verify(r.shape, item, key)
  api.components.schemas[upper(key) + 'Item'] = r.shape
}
const defaults = {
  ordersUpdate: 'EQ1007',
  issue: 'S8-TEST-01',
  disable: 'S8-260101',
  assign: 'C1001',
  verify: 'DD814',
  restore: 'P1028',
  retry: 'SYNC1',
  recheck: 'R1',
  revoke: 'P1026',
  settle: 'BILL2',
  annualPublish: 'YEAR1',
  annualUpdate: 'YEAR1',
  reconcile: 'BILL0',
  online: 'SV1',
}
const specific = {
  annualCreate: {
    ...example(ops.annualCreate.body),
    year: Number(samples.orders[0].start.slice(0, 4)),
    metric: '有效局数',
  },
  adsCreate: { ...example(ops.adsCreate.body), end: samples.ads[0].end },
  reportsCreate: { ...example(ops.reportsCreate.body), date: samples.orders[0].start },
  venuesCreate: { ...example(ops.venuesCreate.body), clubId: 'C1008' },
  notificationsCreate: { ...example(ops.notificationsCreate.body), recipient: '王明' },
  settle: { date: samples.orders[0].start },
  assign: { ids: ['S8-260101', 'S8-260102', 'S8-TEST-01'], confirmRelease: false },
  register: { ids: ['S8-01', 'S8-02', 'S8-03'] },
  saveRules: { pro: preset[0], standard: preset[1], practice: preset[2] },
  categoriesToggle: { enabled: false, note: '' },
  notificationsToggle: { enabled: false, note: '' },
  packagesPublish: { published: false, note: '' },
  venuesPublish: { published: false, note: '' },
}
const useCases = [
  '总览提供新建球房、待处理反馈轮播和处理入口。会话登录由外部登录服务完成。总览的球房数、在线率、今日对局和待办分别汇总 clubs、devices、matches、refunds。趋势图使用 trend 的最后 7 或 30 天。',
  '先新建球房并保存管理员，随后建单，再分配设备。分配与付款彼此独立。收款仅由小程序支付成功事件生成，平台只读。每个订单用自己的 payments，不能按日期把不同订单合并。',
  'users.id 是账号主键。按账号关联 players.id、matches.a/b、purchases.userId、invites.host/guest、feedback.userId 和 logs.targetId。按 purchases.id 关联 refunds.purchaseId。只有正常用户可以新增授权，当前每个管理员限一家球房。限制后暂停授权，恢复时保留原关系。',
  '先批量登记，再逐台请求签发和查询盒贴。预览未生成或已用的盒贴只读台账状态，只有已签发且未停用的设备可读取 code 和 payload。列表、导出和日志不能携带激活码。设备移出球房后旧激活记录、盒贴不能继续用于新的分配。激活提醒由小程序成功激活产生，平台读取并标记已读。',
  '反馈使用提交时的对阵、比分和判定快照，优先用 shotClips 中局号和杆号同时匹配的片段，matchUrl 为对局视频。缺失时显示暂无录像。内部依据只供平台人员查看，客户端只能收到处理结果。停用纠错项保留历史快照。',
  '服务监控仅展示全平台 services。主机巡检按球房汇总 devices，未分配设备可生成报表，分配后只看当前代次。设备激活不代表巡检完成。取同一设备、同一 binding 下日期最新的报表。视觉与存储异常仅在复检为全部正常时关闭，仍有异常只记日志，离线告警通过确认恢复关闭。新一轮分配不可使用上一轮检测结果。',
  '规则配置仅用于后续新对局。开启子项时开启所有前置项，关父项时递归关闭子项。series 与 aggregate 互斥，referee 与 noRef 互斥。关闭 penalty 时 minPenalty 数值保留但不生效。见[三模式默认值与依赖](规则键表.md)。',
  'matches 与 corrections、videos 均按场次 ID 关联。更正判定保存原判、申请和最终结果，不重算战绩。录像清理周期以录制日为起点，过期清理由服务端执行。',
  '有效局数为历史累计，不能用 matches 的场次数量代替。交手胜负从 a 方视角统计，历史参赛人未开通平台账号时依然可出现在档案接口。',
  '公告保存为草稿，发布前可预览。广告先上传二进制，再提交返回的 url、mime、fileName。补发结果以 deliveries 最新尝试为准。广告到期或下架时停止投放并从同步列表移除。更新投放保留同店同机的历史。',
  '套餐订单与设备订单独立。退款审批后由服务端更新原订单和退款状态。分润按分计算，球房分润等于实收分值乘万分比后除 10000 并四舍五入，平台取剩余。比例为 null 时尚未配置，0 表示已设置为零。到账登记只记录结算结果。',
  '取 venues 中已发布的球房，按账号选择发起人和受邀人。营业开始时刻可约，结束时刻不可约。开始 10:00 结束 02:00 时，次日 01:00 在营业时段。',
]
const parts = sections.map(() => [])
const allRows = []
const kind = (s) => (s.type === 'array' ? kind(s.items) + '[]' : s.format || s.type)
function fields(shape, prefix = '', input = true, sample) {
  let lines = []
  for (const [key, s] of Object.entries(shape.properties || {})) {
    const name = prefix + key
    const hint = [
      s.description,
      s.enum?.map((v) => (v === '' ? '空串' : v)).join(' / '),
      s.pattern ? '正则 `' + s.pattern + '`' : '',
      s.type === 'integer' && !s.enum ? s.minimum + ' ~ ' + s.maximum : '',
      s.maxLength && !s.enum
        ? s.minLength === s.maxLength
          ? '固定长度 ' + s.maxLength
          : '长度 ' + s.minLength + ' ~ ' + s.maxLength
        : '',
      s.type === 'array' ? '数量 ' + s.minItems + ' ~ ' + s.maxItems : '',
    ]
      .filter(Boolean)
      .join('。')
    const value = sample && Object.hasOwn(sample, key) ? sample[key] : s.example
    const valueText =
      s.type === 'object'
        ? '见子字段'
        : s.type === 'array'
          ? '见 JSON'
          : value == null
            ? 'null'
            : value === ''
              ? '""'
              : String(value).replaceAll('|', '&#124;').replaceAll('\n', ' ').slice(0, 70)
    lines.push(
      '| `' +
        name +
        '` | ' +
        kind(s) +
        (s.nullable ? ' / null' : '') +
        ' | ' +
        (shape.required.includes(key) ? '是' : '否') +
        ' | ' +
        valueText +
        ' | ' +
        hint.replaceAll('|', '&#124;') +
        ' |',
    )
    if (s.type === 'object' && !['pro', 'standard', 'practice'].includes(key))
      lines = lines.concat(fields(s, name + '.', input, sample?.[key]))
    if (s.type === 'array' && s.items.type === 'object')
      lines = lines.concat(fields(s.items, name + '[].', input, sample?.[key]?.[0]))
  }
  return lines
}
const table = (shape, input, sample, prefix = '') =>
  [
    '| 字段 | 类型 | ' + (input ? '必传' : '必返') + ' | 示例 | 备注与约束 |',
    '| --- | --- | --- | --- | --- |',
    ...fields(shape, prefix, input, sample),
    '',
  ].join('\n')
const common = '[通用请求头、返回格式和错误码](README.md#common)'
for (const [key, op] of Object.entries(ops)) {
  const { method, path: route, title, group, collection: col, target } = op
  const isUpload = key === 'upload',
    hasId = route.includes('{id}'),
    mut = method !== 'GET',
    write = hasId && mut
  const sampleId = hasId
    ? defaults[key] || samples[target]?.[0]?.id || (key === 'label' ? 'S8-TEST-01' : '')
    : ''
  const sampleSize = col === 'orders' ? 2 : 1
  const resultId =
    sampleId ||
    (key === 'register'
      ? 'B42'
      : key === 'ordersCreate'
        ? 'EQ1008'
        : key === 'clubsCreate'
          ? 'C1009'
          : key === 'logout'
            ? 'A001'
            : 'new-1001')
  const params = []
  if (hasId)
    params.push({
      name: 'id',
      in: 'path',
      required: true,
      description: '目标 ' + (target || 'devices') + '.id，编码为单段路径',
      schema: { type: 'string' },
      example: sampleId,
    })
  if (col)
    for (const [name, description, schema] of [
      ['page', '从 1 开始的页码', num('页码', 1, 1)],
      [
        'size',
        '每页 1–200 条，前端每次请求 200 条，示例取 ' + sampleSize + ' 条',
        num('页大小', sampleSize, 1, 200),
      ],
    ])
      params.push({ name, in: 'query', required: true, schema, description })
  if (write)
    params.push({
      name: 'If-Match',
      in: 'header',
      required: true,
      description: '目标记录 version 加双引号，如 "1"',
      schema: { type: 'string' },
      example: '"1"',
    })
  if (mut)
    params.push({
      name: 'Idempotency-Key',
      in: 'header',
      required: true,
      description: '每个新写操作生成独立 UUID，同一写入重试复用',
      schema: { type: 'string', format: 'uuid' },
      example: '4aa57412-a3ae-4a46-9ec2-' + String(allRows.length + 1).padStart(12, '0'),
    })
  const dataShape = col
    ? object({
        items: { type: 'array', description: '本页记录列表', items: ref(upper(col) + 'Item') },
        total: num('筛选前该账号有权读取的记录总数', samples[col].length),
      })
    : op.out || ref('Ack')
  const result = {
    code: 0,
    message: '成功',
    requestId: requestId.example,
    data: col
      ? { items: samples[col].slice(0, sampleSize), total: samples[col].length }
      : op.out
        ? example(op.out)
        : { id: resultId },
  }
  const output = response(dataShape)
  const validShape = col
    ? response(object({ items: { type: 'array', items: resources[col].shape }, total: num('总数') }))
    : response(op.out || ack)
  verify(validShape, result, key)
  const spec = {
    tags: [sections[group]],
    operationId: key,
    summary: title,
    description: op.desc || title,
    parameters: params,
    responses: {
      200: { description: '成功', content: { 'application/json': { schema: output, example: result } } },
    },
  }
  for (const code in codes)
    if (!['412', '413'].includes(code) || (code === '412' && write) || (code === '413' && isUpload))
      spec.responses[code] = { $ref: '#/components/responses/E' + code }
  let input = specific[key] || (op.body && example(op.body))
  if (key.endsWith('Update')) {
    const row = samples[target].find((r) => r.id === sampleId)
    input = Object.fromEntries(Object.keys(op.body.properties).map((k) => [k, row[k]]))
  }
  if (op.body) {
    if (!isUpload) verify(op.body, input, key)
    spec.requestBody = {
      required: true,
      content: {
        [isUpload ? 'multipart/form-data' : 'application/json']: {
          schema: op.body,
          ...(isUpload ? {} : { example: input }),
        },
      },
    }
  }
  ;(api.paths[route] ??= {})[method.toLowerCase()] = spec
  const entry =
    '| [' +
    title +
    '](' +
    file(group) +
    '#' +
    key +
    ') | `' +
    method +
    ' ' +
    route +
    '` | `' +
    key +
    '` |'
  allRows.push(entry)
  const blockParts = [
    '<a id="' + key + '"></a>',
    '## ' + title,
    '`' + method + ' ' + route + '`　·　`' + key + '`',
    op.desc || '',
    common,
    '### 请求',
  ]
  if (params.length)
    blockParts.push(
      [
        '| 参数 | 位置 | 类型 | 必传 | 备注 |',
        '| --- | --- | --- | --- | --- |',
        ...params.map(
          (p) =>
            '| `' + p.name + '` | ' + p.in + ' | ' + p.schema.type + ' | 是 | ' + p.description + ' |',
        ),
      ].join('\n'),
    )
  if (op.body && op.body.required?.length) blockParts.push(table(op.body, true, input))
  if (key === 'saveRules') blockParts.push('三个模式对象均须提交[规则键表](规则键表.md)中的全部键。')
  blockParts.push(
    block(
      [
        method + ' ' + base + endpoint(op, sampleId) + (col ? '?page=1&size=' + sampleSize : ''),
        'Accept: application/json',
        ...params.filter((p) => p.in === 'header').map((p) => p.name + ': ' + p.example),
        ...(mut
          ? [
              isUpload
                ? 'Content-Type: multipart/form-data; boundary=<浏览器自动生成>'
                : 'Content-Type: application/json',
              '',
              isUpload ? 'file=<二进制文件>' : json(input),
            ]
          : []),
      ].join('\n'),
      'http',
    ),
  )
  blockParts.push(
    '### 成功响应',
    col
      ? '`data.total` 为资源总数，`data.items` 为本页数组，空页返回 `[]`。下表描述数组内的单条记录。'
      : '字段位于 `data` 对象内。',
    table(col ? resources[col].shape : op.out || ack, false, col ? result.data.items[0] : result.data),
    block(json(result)),
    '[返回目录](README.md) · [本章顶部](#top)',
  )
  parts[group].push({ title, key, method, path: route, body: blockParts.filter(Boolean).join('\n\n') })
}
for (const [i, items] of parts.entries()) {
  const text = [
    '<a id="top"></a>',
    '# ' + sections[i],
    '[联调首页](README.md)　·　[OpenAPI 文件](openapi.json)',
    useCases[i],
    ...items.map((v) => '- [' + v.title + '](#' + v.key + ')　`' + v.method + ' ' + v.path + '`'),
    ...items.map((v) => v.body),
  ].join('\n\n')
  await fs.writeFile(path.join(out, file(i)), text + '\n')
}
await fs.writeFile(
  path.join(out, '规则键表.md'),
  [
    '# 斯诺克规则键表',
    '[返回规则接口](06-斯诺克规则.md)',
    '表中三列分别为 pro、standard、practice。true 和 false 是布尔值。minPenalty 和 shotLimit 为整数，0 秒表示不限时。',
    '',
    '| 分类 | 键 | 专业 | 标准 | 练习 | 前置项 | 说明 |',
    '|---|---|---|---|---|---|---|',
    ...rows.map(
      (r) =>
        '| ' +
        [
          r.group,
          '`' + r.id + '`',
          ...preset.map((m) => m[r.id]),
          r.parents.join('、') || '无',
          r.name + '。' + r.desc + (r.choices ? ' 可选 ' + r.choices.join('、') : ''),
        ].join(' | ') +
        ' |',
    ),
  ].join('\n') + '\n',
)
await SwaggerParser.validate(JSON.parse(json(api)))
await fs.writeFile(path.join(out, 'openapi.json'), json(api) + '\n')
const routeRows = menus.flatMap(([group, title, icon, tabs]) =>
  Object.entries(tabs).map(([key, label]) => {
    const reads = readsFor(key === '1-2' ? 'users' : group)
    if (reads.some((k) => !ops[k]?.collection)) throw Error('未登记的依赖 ' + key)
    return (
      '| ' +
      title +
      ' · ' +
      label +
      ' | `#/' +
      key +
      '`' +
      (key === '1-0' ? '、`#/1-0/:id`' : '') +
      ' | ' +
      reads.map((k) => '`' + ops[k].path + '`').join('、') +
      ' |'
    )
  }),
)
const intro = await fs.readFile(new URL('./guide.md', import.meta.url), 'utf8')
await fs.writeFile(
  path.join(out, 'README.md'),
  intro
    .replace('{COUNT}', allRows.length)
    .replace('{ROUTES}', routeRows.join('\n'))
    .replace('{VERSION}', api.info.version)
    .replace(
      '{CHAPTERS}',
      sections
        .map((s, i) => '- [' + s + '](' + file(i) + ') · ' + parts[i].length + ' 个接口')
        .join('\n'),
    ) +
    '\n## 接口索引\n\n| 功能 | 方法和路径 | 前端操作名 |\n| --- | --- | --- |\n' +
    allRows.join('\n') +
    '\n',
)
await buildReference({ out, sections, parts, file, useCases, version: api.info.version })
console.log('已生成并验证 ' + allRows.length + ' 个接口，' + sections.length + ' 个分册及规则键表。')
