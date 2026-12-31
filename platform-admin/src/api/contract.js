// 页面、HTTP 客户端、演示数据、OpenAPI 和联调手册使用同一份定义。
import { rows } from '../domain/rules.js'
export const sections = [
  '账号与总览',
  '球房与订单',
  '用户管理',
  '设备管理',
  '纠错与复核',
  '巡检与运维',
  '斯诺克规则',
  '对局与录像',
  '球员数据',
  '内容与广告',
  '权益与交易',
  '球友约球',
]
export const str = (description, example = '', maxLength = 200, minLength = 1) => ({
  type: 'string',
  description,
  example,
  minLength,
  maxLength,
})
const empty = (d, x = '', n = 200) => str(d, x, n, 0)
export const num = (description, example = 1, minimum = 0, maximum = Number.MAX_SAFE_INTEGER) => ({
  type: 'integer',
  description,
  example,
  minimum,
  maximum,
})
const bool = (description, example = false) => ({ type: 'boolean', description, example })
const one = (d, ...choices) => ({
  ...str(d, choices[0]),
  enum: choices,
  minLength: choices.includes('') ? 0 : 1,
})
const state = (...values) => one('当前状态', ...values)
export const object = (properties, description = '记录') => ({
  type: 'object',
  properties,
  description,
  required: Object.keys(properties).length ? Object.keys(properties) : undefined,
  additionalProperties: false,
})
const list = (description, items, minItems = 0, maxItems = 10000) => ({
  description,
  type: 'array',
  items,
  minItems,
  maxItems,
})
const date = (description, x = '2026-12-30') => ({ ...str(description, x, 10, 10), format: 'date' })
const ts = (d, x = '2026-12-30 15:18:00') => empty(d + '，北京时间，未发生为空串', x, 19)
const id = str('记录唯一标识，详情、修改和动作路径使用此值', 'C1001', 100)
const ver = num('乐观锁版本，修改时用原值发送 If-Match', 1, 1)
const clubId = str('球房 ID，对应 clubs.id', 'C1001')
const deviceId = str('设备编号，对应 devices.id', 'S8-260101', 100)
const matchId = str('场次编号，对应 matches.id', 'M8126')
const userId = str('提交用户账号，与 users.id 或历史 players.id 关联', 'P1026')
const note = str('操作原因或处理说明，去除首尾空白', '已与负责人核实', 300)
const optionalNote = empty('操作说明，选填，未填写传空字符串', '', 300)
const rate = {
  ...num('默认分润比例，万分比，100 表示 1%，null 表示未设置', 100, 0, 10000),
  nullable: true,
}
const phone = {
  ...str('中国大陆手机号，写入 11 位，显示及导出时脱敏', '13800002060', 11, 11),
  pattern: '^1[0-9]{10}$',
}
const person = {
  name: str('管理员姓名，手机号已注册时须与账号一致', '张宁', 30),
  phone: { ...phone, example: '13900001234' },
}
const club = {
  name: str('唯一球房名称', '新城台球俱乐部', 60),
  contact: str('球房联系人', '王宁', 30),
  phone: { ...phone, example: '13700004567' },
  province: str('省或直辖市', '北京市'),
  city: str('地级市或直辖市', '北京市'),
  district: str('区县', '东城区'),
  address: empty('详细地址，选填时可传空串', '长安街 1 号'),
  rate,
}
const terms = {
  clubId,
  sales: str('销售人员姓名，手填', '周航', 30),
  kind: one('购买方式', '租赁', '买断'),
  quantity: num('设备台数', 3, 1, 999),
  pricing: one('计价方式，unit 为按单台填写，total 为总价。提交金额均为整单分值', 'unit', 'total'),
  start: date('起租日或买断销售日期'),
  months: num('租赁月数，新签至少 24 个月，历史订单允许 12，买断传 0', 24, 0, 1200),
  cycle: one('付款周期，买断传空串', '月付', '季付', '年付', ''),
  price: num('整单月租金或买断总价，分。按单台计价需先乘台数', 114000, 1),
  deposit: num('整单押金，分。买断传 0', 900000),
}
const payment = {
  receipt: str('小程序支付流水号，去重键', 'JF10060001'),
  date: date('支付成功日期'),
  paidAt: ts('小程序回传的支付成功时间，历史仅知日期时为空串'),
  cents: num('本笔实收，分', 128000, 1),
  method: str('小程序支付渠道', '微信支付'),
  breakdown: str('押金优先抵扣，再按账期抵扣租金', '租金 ¥1,280.00'),
}
const report = {
  deviceId,
  date: date('检测日期，不晚于今天'),
  vision: one('视觉检测结果', '正常', '画面异常', '标定异常', '摄像头取流失败'),
  storage: one('存储检测结果', '正常', '空间不足', '写入异常'),
  freeMb: num('空间不足时为剩余空间，MB，其他情况传 0', 0),
}
const notification = {
  condition: one(
    '条件，阈值单位依次为分钟、GB、次、次',
    '主机离线',
    '存储不足',
    '录像生成失败',
    '视觉检测异常',
  ),
  recipient: str('通知接收人', '赵宁'),
  channel: one('通知渠道', '短信', '站内信'),
  threshold: num('触发阈值，正整数', 5, 1, 999999),
}
const category = {
  name: str('纠错项名称，不重复', '计时错误', 16),
  description: empty('问题定义，可留空', '计时起止异常', 120),
  sort: num('插入位置，从 1 起，最大为保存后的总条数，其余项顺延', 1, 1, 9999),
}
const result = {
  decision: one('复核结论', '确认有误', '维持原判', '无法判定', '其他'),
  basis: str('仅内部可见的判定依据', '已核对单杆录像', 1000),
  result: str('客户可见的处理结果', '漏计红球 1 分，已复核', 1000),
}
const review = {
  decision: one('结论', '同意更正', '驳回更正', '修改结论'),
  final: str('最终结果，同意用申请值，驳回用原判，修改时手填', '有效进球'),
  note,
}
const annual = {
  year: num('报告年度，不晚于今年', 2026, 1000, 9999),
  scope: str('全平台或球房名称', '全平台'),
  threshold: num('参榜最少局数', 20, 1),
  metric: one('荣誉指标', '单杆最高', '胜率', '有效局数'),
}
const announcement = {
  title: str('公告标题', '球房维护安排', 100),
  audience: str('全部球员、全部球房或指定球房名称', '全部球房'),
  content: str('公告正文，支持换行', '周三凌晨三点进行例行维护。', 5000),
}
const media = {
  url: str('可访问的素材 URL，来自上传接口', '/demo/hall.png', 2048),
  mime: str('媒体 MIME 类型', 'image/png'),
  fileName: str('素材原文件名', 'hall.png', 255),
}
const ad = {
  name: str('广告名称，不重复', '冬季推广', 60),
  ...media,
  clubIds: list('目标球房 ID，去重', clubId, 1),
  end: str('下架时间，YYYY-MM-DD HH:mm，须晚于当前时间', '2027-12-31 23:59', 16),
}
const pkg = {
  name: str('唯一套餐名称', '回看季卡', 100),
  price: num('售价，分，0 表示免费', 7990, 0, 99999999999),
  days: num('有效天数', 90, 1, 99999),
  content: str('权益说明', '全场回看', 100),
}
const listing = {
  clubId,
  open: str('营业开始 HH:mm', '10:00', 5),
  close: str('营业结束 HH:mm，早于开始表示跨夜', '02:00', 5),
}
const invitation = {
  host: str('发起人账号', 'P1026'),
  guest: str('受邀人账号，不得与发起人相同', 'P1027'),
  clubId,
  time: str('开始时间，YYYY-MM-DD HH:mm，在营业时间内', '2026-12-31 20:00', 16),
  status: state('待处理', '待赴约', '已拒绝', '已完成'),
}
const reply = str('向用户或球房公开的回复', '情况已核实，感谢反馈。', 500)
const mode = object(
  Object.fromEntries(
    rows.map((r) => [
      r.id,
      r.choices
        ? { ...num(r.name, r.choices[0]), enum: r.choices }
        : bool(r.group + ' · ' + r.name, r.bits[0] === '1'),
    ]),
  ),
  '规则键值，依赖及互斥见规则表',
)
const rules = { pro: mode, standard: mode, practice: mode }
const retention = {
  full: num('全场录像保存天数', 30, 1, 3650),
  shot: num('单杆视频保存天数', 30, 1, 3650),
  clip: num('精彩集锦保存天数', 90, 1, 3650),
}
const toggle = state('已启用', '已停用'),
  published = state('草稿', '已发布', '已下架')
export const resources = {},
  ops = {}
function entity(key, group, title, fields, desc = '') {
  resources[key] = { key, group, title, shape: object({ id, version: ver, ...fields }, title), desc }
  ops[key] = { group, title: '查询' + title, method: 'GET', path: '/' + key, collection: key, desc }
}
entity(
  'trend',
  0,
  '对局趋势',
  { date: date('统计日'), matches: num('该日场次', 38) },
  '按日期升序返回最近 30 天，含今天。',
)
entity('clubs', 1, '球房', { ...club }, '按球房 ID 关联管理员、订单与设备。没有接入状态字段。')
entity(
  'orders',
  1,
  '设备订单',
  {
    ...terms,
    payments: list('小程序支付成功后入账，按支付时间顺序，后台只读', object(payment, '收款流水')),
  },
  'id 为 EQ 订单号。按起租日推算账单，未到期不计入当前应收。',
)
entity(
  'users',
  2,
  '平台用户',
  {
    name: str('当前账号的用户姓名或显示名', '林川', 30),
    phone,
    source: str('注册来源', '微信'),
    clubId: empty('授权管理的球房 ID，未授权为空串'),
    status: state('正常', '已限制'),
    reason: empty('当前限制原因', '', 300),
  },
  'id 为账号，球员档案按此 ID 关联。',
)
entity('logs', 2, '操作日志', {
  target: str('所属资源名', 'users'),
  targetId: str('关联记录 ID', 'P1026'),
  time: ts('操作时间'),
  actor: str('操作人', '沈欣'),
  action: str('操作类型', '添加备注'),
  note: empty('操作说明', '跟进用户反馈', 1000),
})
entity(
  'devices',
  3,
  '设备台账',
  {
    clubId: empty('当前球房 ID，未分配为空串', 'C1001'),
    batch: empty('登记批次号', 'B1001'),
    binding: num('分配代次，每次变更球房递增', 1),
    activatedAt: ts('激活时间'),
    operator: empty('激活经办人', '周明'),
    disabled: bool('停用仍占名额'),
    issued: bool('当前是否存在待使用的一次性盒贴'),
    labelHistory: one(
      '已使用代表本次扫码已核销，历史激活代表无核销记录的已激活设备，需换新码代表解绑后旧码作废，无历史传空串',
      '',
      '已使用',
      '历史激活',
      '需换新码',
    ),
    inspectionReady: bool(
      '当前分配代次是否已收到电视、取流、记分、存储的完整正常巡检基线，不能由激活成功推断',
    ),
    network: state('在线', '离线', '待连接'),
    heartbeat: ts('最近心跳'),
  },
  'id 即设备编号。激活码不出现在设备列表、日志或导出。',
)
entity('activations', 3, '激活提醒', {
  clubId,
  deviceId,
  time: ts('激活时间'),
  operator: str('经办人', '周明'),
  read: bool('当前管理员已读'),
})
entity('feedback', 4, '用户反馈', {
  userId,
  clubId,
  duel: empty('提交时的对阵快照，缺失传空串'),
  score: empty('提交时的比分快照，缺失传空串'),
  shotInfo: empty('原始击球判定'),
  evidence: empty('用户补充的问题描述', '', 1000),
  matchUrl: empty('提交时关联的对局视频播放地址，缺失传空串', '', 2048),
  shotClips: list(
    '按局和杆号升序，独立于当前录像库。无片段传空数组',
    object({
      frame: num('局号', 1, 1),
      shot: num('杆号', 1, 1),
      url: str('对应单杆播放地址', 'https://media.example.com/shot.mp4', 2048),
    }),
  ),
  reply: empty('发给用户的消息，未发出为空串', '', 1000),
  sentAt: ts('消息发送时间', ''),
  user: str('提交人快照', '林川'),
  type: str('错误类型快照', '判罚错误'),
  matchId,
  frame: num('局号', 1),
  shot: num('杆序号', 12),
  time: ts('提交时间'),
  status: state('待处理', '已处理'),
  decision: empty('已处理结论'),
  basis: empty('内部依据', '', 1000),
  result: empty('客户可见结果', '', 1000),
  resolvedAt: ts('处理时间', ''),
})
entity('categories', 4, '纠错项配置', { ...category, status: toggle })
entity('reports', 5, '检测报表', {
  ...report,
  binding: num('检测时分配代次', 1),
  status: state('已通过', '预警', '已复检'),
})
entity('alerts', 5, '异常告警', {
  source: str('设备编号或服务 ID', 'S8-260201'),
  clubId: empty('所属球房 ID，全平台告警为空串', 'C1002'),
  type: one('报警类别', '离线', '视觉', '存储', '服务'),
  reason: str('告警内容', '心跳超时'),
  time: ts('上报时间'),
  status: state('待处理', '处理中', '已恢复'),
})
entity('services', 5, '服务监控', {
  name: str('服务名称', '计分服务'),
  type: str('服务分类', '应用服务'),
  heartbeat: ts('最近心跳'),
  status: state('在线', '离线', '异常'),
})
entity('notifications', 5, '通知设置', { ...notification, status: toggle })
entity('diagnostics', 5, '日志诊断', {
  time: ts('发生时间'),
  source: str('事件来源', '主机'),
  ref: str('设备编号或场次 ID', 'S8-260201'),
  event: str('事件概要', '心跳超时'),
  advice: str('排查建议', '检查设备供电与网络'),
  status: state('异常', '正常'),
})
entity('rules', 6, '规则配置', rules, '单行 id=snooker，三个对象顺序为专业、标准、练习。')
entity('matches', 7, '对局场次', {
  clubId,
  deviceId,
  date: date('对局日期'),
  a: str('主方账号', 'P1026'),
  b: str('对方账号', 'P1027'),
  scoreA: num('主方得分', 52),
  scoreB: num('对方得分', 21),
  mode: one('比赛模式', '标准', '专业', '练习'),
  status: state('进行中', '已结束'),
})
entity('corrections', 7, '更正与复核记录', {
  matchId,
  event: str('事件定位', '第16杆'),
  original: str('原判', '犯规'),
  requested: str('更正申请', '有效进球'),
  decision: empty('复核结论'),
  final: empty('最终判定'),
  note: empty('复核依据', '', 300),
  status: state('待复核', '已复核'),
})
entity('videos', 7, '录像', {
  matchId,
  type: one('视频类型', '全场录像', '单杆视频', '精彩集锦'),
  frame: num('局号，非单杆为 0'),
  shot: num('杆号，非单杆为 0'),
  time: ts('录制时间'),
  url: empty('可播放时返回授权 URL，其他状态为空', '/demo/sample-match.mp4', 2048),
  error: empty('失败原因'),
  status: state('可播放', '生成中', '生成失败', '已清理', '录制中'),
})
entity('retention', 7, '清理周期', retention, '单行 id=video，只配置预计清理时间。')
entity(
  'players',
  8,
  '球员档案',
  {
    name: str('球员显示名', '林川'),
    games: num('累计有效局数，非场次列表条数', 86),
    highest: num('最高单杆分', 72),
    status: state('活跃', '不活跃', '暂无统计'),
  },
  'id 为球员账号，含只有历史参赛或约球记录的球员。个人档案汇总与导出排除状态为暂无统计的历史账号。',
)
entity('rivals', 8, '交手统计', {
  a: str('球员账号', 'P1026'),
  b: str('对手账号', 'P1027'),
  wins: num('前者获胜局数', 7),
  losses: num('前者失利局数', 5),
})
entity('annual', 8, '年度报告', { ...annual, status: published })
entity('notices', 9, '系统公告', { ...announcement, actor: str('发布人', '沈欣'), status: published })
entity('ads', 9, '电视广告', { ...ad, status: state('投放中', '已过期', '已下架') })
entity('deliveries', 9, '电视端同步', {
  clubId,
  deviceId,
  adId: str('广告 ID', 'AD1'),
  status: state('已同步', '同步失败', '待同步'),
  attempts: list(
    '按时间正序，保留失败历史',
    object({
      time: ts('发起时间'),
      action: one('触发原因', '首次同步', '更新投放', '补发'),
      result: str('结果', '已同步'),
      reason: empty('失败原因'),
    }),
  ),
})
entity('packages', 10, '套餐商品', { ...pkg, status: published })
entity('purchases', 10, '套餐订单', {
  userId,
  product: str('套餐名称快照', '录像月卡'),
  cents: num('实付金额，分', 2990),
  method: str('支付渠道', '微信支付'),
  status: state('已支付', '待核对', '已核对', '已退款'),
})
entity('refunds', 10, '退款处理', {
  purchaseId: str('套餐订单号', 'DD815'),
  cents: num('申请金额，分', 990),
  reason: str('申请原因', '重复购买'),
  note: empty('审核说明', '', 300),
  status: state('待审核', '已退款', '已驳回'),
})
entity('shares', 10, '分润账单', {
  clubId,
  period: str('账期 YYYY-MM', '2026-11'),
  count: num('消费笔数', 86),
  cents: num('本期实收，分', 221140),
  base: rate,
  rate: { ...rate, description: '本期分润比例，万分比，null 为未配置' },
  custom: bool('本期已手调'),
  questions: list(
    '异议记录，按时间升序',
    object({
      time: ts('提交时间'),
      question: str('异议内容', '请复核比例'),
      reply: empty('平台回复', '', 500),
      repliedAt: ts('回复异议时间', ''),
    }),
  ),
  confirmed: empty('球房确认日期 YYYY-MM-DD'),
  settled: empty('到账日期 YYYY-MM-DD'),
  status: state('待分润', '待对账', '已核对', '已结算'),
})
entity('venues', 11, '可约球房', { ...listing, status: state('草稿', '已发布', '已取消') })
entity('invites', 11, '约球信息', invitation)
entity('complaints', 11, '约球反馈', {
  userId,
  clubId,
  type: str('反馈类别', '爽约'),
  content: str('反馈内容', '对方未按时到店'),
  reply: empty('平台回复', '', 500),
  status: state('待回复', '已回复'),
})

export const ack = object({
  id: { ...id, description: '受影响记录 ID，批量登记返回批次号，退出时为管理员 ID' },
})
const edit = (key, target, title, body, desc = '', suffix = '', newItem = false) => {
  ops[key] = {
    group: resources[target].group,
    target,
    title,
    body: object(body),
    desc,
    method: newItem || suffix ? 'POST' : 'PUT',
    path: '/' + target + (newItem ? '' : '/{id}') + suffix,
  }
}
function crud(target, title, fields, desc = '', extra = {}) {
  edit(target + 'Create', target, '新增' + title, { ...fields, ...extra }, desc, '', true)
  edit(target + 'Update', target, '编辑' + title, fields, desc)
}
function act(key, target, title, fields = {}, desc = '') {
  edit(key, target, title, fields, desc, '/' + key)
}
crud('clubs', '球房', club, '创建须带至少一位管理员。编辑资料不改变管理员、设备或账单锁定状态。', {
  managers: list(
    '管理员，姓名和手机号不可空，手机号不可重复，已有用户按手机号匹配',
    object(person),
    1,
    100,
  ),
})
act(
  'manager',
  'clubs',
  '添加管理员',
  person,
  '创建或关联现有正常账号，不能与负责人或其他管理员共用手机号。',
)
act(
  'assign',
  'clubs',
  '保存设备分配',
  {
    ids: list('保存后本店完整设备编号集合，含保留的设备', deviceId),
    confirmRelease: bool('是否确认移出已激活设备'),
  },
  '须先建单。总量不得超过全部订单台数，未分配和本店设备可选。移出清除激活、停用及旧码，改变分配代次。',
)
crud(
  'orders',
  '设备订单',
  terms,
  '起租当日应收押金及首期，短月取月末。已有流水仅可改销售员，仍提交完整字段。保存不生成收款。',
)
act('grant', 'users', '授权管理球房', { clubId })
act(
  'revoke',
  'users',
  '移除授权',
  { clubId },
  '示例要求 P1026 当前授权 C1001。传已授权球房 ID，移除后保留账号。',
)
for (const [k, title] of [
  ['memo', '添加备注'],
  ['restrict', '限制账号'],
  ['restore', '恢复账号'],
])
  act(k, 'users', title, { note }, '操作说明仅内部可见，限制期间暂停球房管理员权限及新约球。')
edit(
  'register',
  'devices',
  '批量登记',
  { ids: list('按顺序提交全部设备编号，同批或库存重复时整批拒绝', deviceId, 1) },
  '单台也传数组，最多一万台。',
  '',
  true,
)
act(
  'disable',
  'devices',
  '停用或启用设备',
  { disabled: bool('true 停用，false 启用', true) },
  '仅已分配设备，保留激活信息、名额和计费。',
)
act('issue', 'devices', '签发盒贴', {}, '未激活且未签发的设备一次一台。生成后通过查询盒贴取码。')
act(
  'seen',
  'activations',
  '标记已读',
  {},
  '示例要求小程序激活后产生未读提醒 ACT1。用提醒记录 ID 和版本提交，不是设备编号。',
)
act('resolve', 'feedback', '处理用户反馈', result, '仅待处理可提交，通知客户时排除内部依据。')
crud(
  'categories',
  '纠错项',
  { ...category, status: toggle },
  '按 sort 插入，至少保留一项已启用的纠错项。修改不影响历史反馈。',
)
for (const target of ['notifications', 'categories'])
  act(
    target + 'Toggle',
    target,
    '启停' + resources[target].title,
    {
      enabled: bool('目标启用状态', true),
      note: optionalNote,
    },
    target === 'categories' ? '至少保留一项已启用的纠错项。' : '',
  )
crud('reports', '检测报表', report, '同一设备同一分配代次同日只允许一份。历史报表不影响新分配。')
crud('notifications', '通知', notification, '新增默认为已停用。条件、接收人、渠道组合不能重复。')
act(
  'recheck',
  'reports',
  '复检',
  { result: one('复检结果', '仍有异常', '全部正常'), note },
  '仅当前分配代次最新预警允许复检。仍有异常仅记录说明，全部正常才恢复检测告警并更新今日报表，原始检查结果保留。',
)
act('handle', 'alerts', '记录告警处理', { note })
act(
  'recover',
  'alerts',
  '确认告警恢复',
  { note },
  '视觉或存储告警须先通过报表复检，离线恢复同步更新设备状态。',
)

act(
  'online',
  'services',
  '确认服务恢复',
  { note },
  '仅处理全平台的离线或异常服务。示例假设 SV1 离线。记分主机离线须通过异常告警确认。',
)
edit(
  'saveRules',
  'rules',
  '保存三套规则',
  rules,
  '全量提交，开启子项同步开启前置项，关闭前置项同步关闭子项，赛制和裁判互斥。',
)
edit('saveRetention', 'retention', '修改清理周期', retention)
act('review', 'corrections', '更正复核', review, '只保存判定和依据，不自动重算比分。')
crud('annual', '年度报告', annual, '同年同范围同指标不可重复。')
crud(
  'notices',
  '系统公告',
  announcement,
  '标题和接收范围组合不得重复，新增或修改内容后保存为草稿，发布需另调发布接口。',
)
crud('ads', '电视广告', ad, '先上传文件，再保存并投放广告，按设备生成同步记录。')
act('off', 'ads', '下架广告')
act('retry', 'deliveries', '补发广告', {}, '仅对投放中且失败的记录补发，受理后检查同步状态。')
crud('packages', '套餐商品', pkg, '修改不影响历史订单或已购权益。')
for (const target of ['annual', 'notices', 'packages', 'venues'])
  act(target + 'Publish', target, '变更发布状态 · ' + resources[target].title, {
    published: bool('true 发布，false 下架或取消展示', true),
    note: optionalNote,
  })
act('verify', 'purchases', '核对订单', { note: optionalNote })
act(
  'refund',
  'refunds',
  '审核退款',
  { approved: bool('是否同意退款', true), note },
  '仅待审核可提交，退款成功同步更新套餐订单，实付金额保留。',
)
act(
  'adjust',
  'shares',
  '调整本期分润',
  { rate: num('本期分润万分比', 5000, 0, 10000) },
  '本期分润四舍五入到分，余额归平台，已核对不可调。恢复默认比例时传 base。提交值与 base 相同则取消本期自定义标记，后续随默认值更新。',
)
act('answer', 'shares', '回复首条未解决异议', { reply })
act(
  'reconcile',
  'shares',
  '确认对账',
  { note: optionalNote },
  '示例假设 BILL0 为待对账且已回复全部异议。须有本期比例，对账后锁定。提交前重读当前版本。',
)
act(
  'settle',
  'shares',
  '登记结算',
  { date: date('实际到账日，晚于账期，不早于确认日且不晚于今天') },
  '仅登记已核对账单的到账结果，不触发转账。',
)
crud('venues', '可约球房', listing, '每家球房只能登记一次，新建为草稿，发布后开放约球。')
crud('invites', '约球', invitation, '双方不同，须为可约球房营业时间，不允许同店同刻同双方重复约球。')
act('reply', 'complaints', '回复约球反馈', { reply })
ops.session = {
  group: 0,
  title: '当前管理员',
  path: '/session',
  method: 'GET',
  out: object({
    id: str('管理员 ID', 'A001'),
    name: str('显示名', '沈欣'),
    role: str('角色', '平台管理员'),
  }),
}
ops.logout = { group: 0, title: '退出登录', path: '/session/logout', method: 'POST', body: object({}) }
ops.upload = {
  group: 9,
  title: '上传广告素材',
  path: '/media',
  method: 'POST',
  body: object({
    file: { type: 'string', format: 'binary', description: '图片或视频二进制，非空，最大 50 MiB' },
  }),
  out: object(media),
  desc: '使用 multipart/form-data，文件字段名 file，浏览器自动设置 boundary。',
}
ops.label = {
  group: 3,
  title: '查询盒贴',
  path: '/devices/{id}/label',
  method: 'GET',
  out: object({
    code: str('盒贴手动输入码。仅在查看有效盒贴时返回，禁止导出或记日志', 'DEMO00000001', 12, 12),
    payload: str('一次性二维码载荷，勿记录到日志', 'DEMO-ONLY-NOT-VALID', 2048),
  }),
  desc: '需额外授权，响应禁止缓存。当前设备已签发且未核销、未停用时可查。未签发时查看盒贴使用台账占位。',
}
export const endpoint = (op, id) => op.path.replace('{id}', encodeURIComponent(id))
export function example(schema) {
  if (schema.type === 'object')
    return Object.fromEntries(Object.entries(schema.properties).map(([k, v]) => [k, example(v)]))
  if (schema.type === 'array') return [example(schema.items)]
  return schema.example
}
