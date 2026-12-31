import { db, clubName, person, find, region } from '../store'
import { pct, money, split } from './billing'
import { ops } from '../api/contract'
export const pageMap = {
  '14-0': 'feedback',
  '14-1': 'categories',
  '15-1': 'alerts',
  '10-0': 'services',
  '10-1': 'reports',
  '10-2': 'notifications',
  '10-3': 'diagnostics',
  '4-0': 'matches',
  '4-4': 'corrections',
  '6-0': 'players',
  '6-1': 'rivals',
  '6-3': 'annual',
  '7-2': 'notices',
  '8-0': 'ads',
  '8-1': 'deliveries',
  '11-0': 'packages',
  '11-3': 'purchases',
  '11-4': 'refunds',
  '11-5': 'shares',
  '12-0': 'venues',
  '12-1': 'invites',
  '12-2': 'complaints',
}
export const createNames = {
  categories: '新增纠错项',
  reports: '生成报表',
  notifications: '新增通知',
  annual: '生成报告',
  notices: '新建公告',
  ads: '新增广告',
  packages: '新增套餐',
  venues: '添加球房',
  invites: '登记约球',
}
const club = ['clubId', '球房', 153, (r) => clubName(r.clubId)],
  dev = ['deviceId', '设备编号', 132],
  ts = ['time', '时间', 164],
  user = ['userId', '球员', 110, (r) => person(r.userId)],
  status = ['status', '状态', 104],
  match = ['matchId', '场次', 96]
export const units = { 主机离线: '分钟', 存储不足: 'GB', 录像生成失败: '次', 视觉检测异常: '次' }
export const cols = {
  feedback: [
    ['id', '反馈编号 / 提交时间', 179, (r) => r.id + ' ' + r.time],
    ['user', '反馈用户', 115],
    ['type', '错误类型', 110],
    [
      'matchId',
      '关联对局',
      219,
      (r) =>
        (r.clubId ? clubName(r.clubId) + ' ' : '') +
        r.matchId +
        ' · 第 ' +
        r.frame +
        ' 局 · 第 ' +
        r.shot +
        ' 杆',
    ],
    status,
  ],
  categories: [
    ['sort', '显示顺序', 95],
    ['name', '纠错项名称', 160],
    ['description', '说明', 295],
    status,
  ],
  alerts: [
    ['source', '设备编号 / 服务', 135, (r) => find('services', r.source)?.name || r.source],
    ['clubId', '球房', 145, (r) => (r.clubId ? clubName(r.clubId) : '全平台')],
    ['type', '类型', 85],
    ['reason', '告警内容', 142],
    ['time', '最近上报', 166],
    status,
  ],
  services: [
    ['name', '服务名称', 180],
    ['scope', '监控范围', 158, (r) => (r.clubId ? clubName(r.clubId) : '全平台')],
    ['type', '类型'],
    ['heartbeat', '最近心跳', 175],
    status,
  ],
  reports: [
    dev,
    ['date', '检测日期'],
    ['vision', '视觉检测'],
    [
      'storage',
      '存储检测',
      155,
      (r) => (r.storage === '空间不足' ? '剩余 ' + (r.freeMb / 1024).toFixed(2) + ' GB' : r.storage),
    ],
    status,
  ],
  notifications: [
    ['condition', '通知条件', 144],
    ['recipient', '接收人'],
    ['channel', '通知方式'],
    ['threshold', '触发阈值', 120, (r) => r.threshold + ' ' + units[r.condition]],
    status,
  ],
  diagnostics: [ts, ['source', '来源'], ['ref', '关联编号'], ['event', '事件', 200], status],
  matches: [
    ['id', '场次', 95],
    club,
    dev,
    ['pair', '对阵', 150, (r) => person(r.a) + ' / ' + person(r.b)],
    ['score', '比分', 98, (r) => r.scoreA + ' : ' + r.scoreB],
    ['mode', '模式', 82],
    status,
  ],
  corrections: [
    match,
    ['event', '事件'],
    ['original', '原判'],
    ['requested', '更正申请'],
    ['final', '更正结果', 120, (r) => r.final || '—'],
    status,
  ],
  players: [['name', '球员'], ['id', '账号'], ['games', '有效局数'], ['highest', '单杆最高'], status],
  rivals: [
    ['a', '球员', 130, (r) => person(r.a)],
    ['b', '对手', 130, (r) => person(r.b)],
    ['total', '交手局数', 130, (r) => r.wins + r.losses],
    ['score', '胜负', 130, (r) => r.wins + ' 胜 ' + r.losses + ' 负'],
    status,
  ],
  annual: [
    ['year', '年度', 92],
    ['scope', '统计范围', 145],
    ['threshold', '参榜门槛', 115, (r) => r.threshold + ' 局'],
    ['metric', '荣誉指标'],
    status,
  ],
  notices: [
    ['title', '标题', 160],
    ['audience', '接收范围', 138],
    ['actor', '发布人', 88],
    ['content', '正文', 228],
    status,
  ],
  ads: [
    ['name', '广告素材名称', 165],
    ['clubIds', '投放球房', 174, (r) => r.clubIds.map(clubName).join('、')],
    ['fileName', '素材文件', 145],
    ['end', '下架时间', 155],
    status,
  ],
  deliveries: [
    club,
    ['adId', '广告素材名称', 160, (r) => find('ads', r.adId)?.name || r.adId],
    dev,
    ['last', '最近同步', 167, (r) => r.attempts.at(-1)?.time || '—'],
    status,
  ],
  packages: [
    ['name', '套餐名称', 145],
    ['price', '售价（元）', 115, (r) => money(r.price)],
    ['days', '有效期', 96, (r) => r.days + ' 天'],
    ['content', '权益内容', 176],
    status,
  ],
  purchases: [
    ['id', '订单号'],
    user,
    ['product', '套餐'],
    ['cents', '实付金额', 117, (r) => money(r.cents)],
    ['method', '支付方式'],
    status,
  ],
  refunds: [
    ['id', '退款单号'],
    ['purchaseId', '订单号'],
    ['cents', '退款金额', 127, (r) => money(r.cents)],
    ['reason', '申请原因', 175],
    status,
  ],
  shares: [
    club,
    ['period', '账期', 98],
    ['count', '订单数', 85],
    ['cents', '实收金额', 115, (r) => money(r.cents)],
    ['base', '默认比例', 98, (r) => pct(r.base)],
    ['rate', '本期比例', 98, (r) => pct(r.rate)],
    ['share', '球房分润', 112, (r) => money(split(r.cents, r.rate))],
    [
      'platform',
      '平台分润',
      115,
      (r) => (r.rate == null ? '—' : money(r.cents - split(r.cents, r.rate))),
    ],
    status,
  ],
  venues: [
    club,
    ['area', '区域', 165, (r) => (find('clubs', r.clubId) ? region(find('clubs', r.clubId)) : '—')],
    ['hours', '营业时间', 155, (r) => r.open + ' – ' + r.close],
    status,
  ],
  invites: [
    ['host', '发起人', 110, (r) => person(r.host)],
    ['guest', '约球对象', 115, (r) => person(r.guest)],
    club,
    ['time', '开始时间', 163],
    status,
  ],
  complaints: [
    ['userId', '反馈人', 110, (r) => person(r.userId)],
    club,
    ['type', '反馈类型'],
    ['content', '反馈内容', 175],
    status,
  ],
}
export function actions(k, r) {
  const a = []
  if (ops[k + 'Update']) a.push(['编辑', k + 'Update'])
  if (ops[k + 'Toggle'])
    a.push([r.status === '已启用' ? '停用' : '启用', k + 'Toggle', { enabled: r.status !== '已启用' }])
  if (ops[k + 'Publish'])
    a.push([
      r.status === '已发布' ? (k === 'venues' ? '取消' : '下架') : '发布',
      k + 'Publish',
      { published: r.status !== '已发布' },
    ])
  if (k === 'feedback' && r.status === '待处理') a.push(['处理反馈', 'resolve'])
  if (k === 'alerts' && r.status !== '已恢复') {
    a.push(['记录处理', 'handle'])
    a.push(
      ['视觉', '存储'].includes(r.type)
        ? ['检测报表', 'goto', { path: '/10-1', query: { q: r.source } }]
        : ['确认恢复', 'recover'],
    )
  }
  if (k === 'services' && ['离线', '异常'].includes(r.status)) a.push(['确认恢复', 'online'])
  if (k === 'reports') {
    if (find('devices', r.deviceId)?.binding !== r.binding) return []
    if (
      r.status === '预警' &&
      !db.reports.some((a) => a.deviceId === r.deviceId && a.binding === r.binding && a.date > r.date)
    )
      a.push(['复检', 'recheck'])
  }
  if (k === 'corrections' && r.status === '待复核') a.push(['复核', 'review'])
  if (k === 'ads' && r.status === '投放中') a.push(['下架', 'off'])
  if (k === 'deliveries' && r.status === '同步失败' && find('ads', r.adId)?.status === '投放中')
    a.push(['补发', 'retry'])
  if (k === 'purchases' && r.status === '待核对') a.push(['核对', 'verify'])
  if (k === 'refunds' && r.status === '待审核')
    a.push(['同意退款', 'refund', { approved: true }], ['驳回', 'refund', { approved: false }])
  if (k === 'shares') {
    a.push(['设置默认比例', 'club'])
    if (r.status === '待分润' || r.status === '待对账') {
      a.push(['调整本期', 'adjust'])
      if (r.questions.some((x) => !x.reply)) a.push(['回复异议', 'answer'])
      else if (r.rate != null) a.push(['对账', 'reconcile'])
    }
    if (r.status === '已核对' && r.rate != null) a.push(['登记结算', 'settle'])
  }
  if (k === 'complaints' && r.status === '待回复') a.push(['回复', 'reply'])
  return a
}
