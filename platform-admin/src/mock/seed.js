import dayjs from 'dayjs'
import { preset } from '../domain/rules.js'
import { resources } from '../api/contract.js'
import { month, today, now, money } from '../domain/billing.js'
export function device(id, batch = '', clubId = '') {
  return {
    id,
    batch,
    clubId,
    binding: clubId ? 1 : 0,
    activatedAt: '',
    operator: '',
    issued: false,
    labelHistory: '',
    inspectionReady: false,
    disabled: false,
    network: '待连接',
    heartbeat: '',
    version: 1,
  }
}
export function seed() {
  const db = Object.fromEntries(Object.keys(resources).map((k) => [k, []]))
  const add = (k, id, data) => db[k].push({ id, version: 1, ...data })
  const day = today(),
    base = day.slice(0, 8) + '01'
  const date = (n) => dayjs(day).subtract(n, 'day').format('YYYY-MM-DD')
  const period = (n) => month(base, -n).slice(0, 7)
  const c = (i) => 'C' + (1001 + i)
  const data = [
    ['创宏台球俱乐部', '上海市', '上海市', '徐汇区', '周明'],
    ['星汇斯诺克', '上海市', '上海市', '静安区', '陈浩'],
    ['蓝湾台球会馆', '浙江省', '杭州市', '拱墅区', '李晨'],
    ['金桥台球中心', '上海市', '上海市', '浦东新区', '吴远'],
    ['方圆台球社', '江苏省', '苏州市', '吴中区', '许悦'],
    ['九球空间', '浙江省', '杭州市', '滨江区', '王凯'],
    ['青橙台球馆', '浙江省', '宁波市', '鄞州区', '林峰'],
    ['东岸斯诺克', '江苏省', '苏州市', '姑苏区', '刘航'],
  ]
  data.forEach(([name, province, city, district, contact], i) => {
    add('clubs', c(i), {
      name,
      province,
      city,
      district,
      contact,
      phone: '1380000206' + i,
      address: '',
      rate: i ? null : 100,
    })
    if (i === 7) return
    add('venues', 'V' + i, { clubId: c(i), open: '10:00', close: '02:00', status: '已发布' })
    for (let j = 0; j < (i ? 6 : 2); j++) {
      const id = 'S8-' + (260101 + 100 * i + j),
        active = id !== 'S8-260202'
      db.devices.push({
        ...device(id, '', c(i)),
        network: id === 'S8-260201' ? '离线' : '在线',
        heartbeat: now(),
        activatedAt: active ? date(60) + ' 10:0' + j + ':00' : '',
        operator: active ? contact : '',
        labelHistory: active ? '历史激活' : '',
        inspectionReady: active,
      })
    }
  })
  db.devices.push(device('S8-260103', '', c(0)))
  for (let i = 1; i <= 10; i++) db.devices.push(device('S8-TEST-' + String(i).padStart(2, '0'), 'TEST'))
  const player = (i) => 'P' + (1026 + i)
  ;['林川', '徐洋', '何晓', '张岩', '唐峰', '陈浩', '陈嘉宁', '林远'].forEach((name, i) => {
    add('players', player(i), {
      name,
      games: [86, 58, 16][i] || 0,
      highest: [72, 63, 35][i] || 0,
      status: i < 3 ? '活跃' : '暂无统计',
    })
    if (i < 3)
      add('users', player(i), {
        name,
        phone: ['18600000182', '13500002181', '15200006655'][i],
        clubId: '',
        status: i === 2 ? '已限制' : '正常',
        reason: i === 2 ? '历史记录未提供' : '',
        source: '微信',
      })
  })
  ;[
    [1, 0, '周航', 0, '月付', 680, 0],
    [2, 0, '周航', -2, '月付', 1280, 3],
    [2, 1, '赵宁', -1, '', 16800, 1],
    [1, 2, '林悦', -4, '季付', 660, 1],
    [2, 3, '周航', -2, '', 15800, 1],
    [1, 4, '林悦', -1, '月付', 620, 2],
    [1, 5, '赵宁', -3, '年付', 600, 1],
  ].forEach(([quantity, club, sales, offset, cycle, price, n], i) => {
    const start = i ? month(base, offset) : day,
      step = cycle === '季付' ? 3 : cycle === '年付' ? 12 : 1
    const cents = price * 100 * step
    add('orders', 'EQ' + (1007 - i), {
      clubId: c(club),
      sales,
      quantity,
      cycle,
      start,
      months: cycle ? 12 : 0,
      price: price * 100,
      kind: cycle ? '租赁' : '买断',
      pricing: 'total',
      deposit: 0,
      payments: Array.from({ length: n }, (_, j) => ({
        receipt: 'JF' + (1007 - i) + '000' + (j + 1),
        cents,
        date: month(start, j * step),
        paidAt: month(start, j * step) + ' 10:0' + j + ':00',
        method: '微信支付',
        breakdown: (cycle ? '租金 ' : '买断款 ') + money(cents),
      })),
    })
  })
  ;[
    18, 21, 13, 25, 22, 32, 28, 20, 26, 24, 17, 19, 31, 35, 23, 24, 19, 28, 24, 36, 32, 25, 23, 22, 26,
    21, 33, 29, 31, 38,
  ].forEach((matches, i) => add('trend', date(29 - i), { date: date(29 - i), matches }))
  db.devices.slice(0, 38).forEach((d, i) =>
    add('matches', 'M' + (8126 - i), {
      deviceId: d.id,
      clubId: d.clubId,
      a: player((i % 3) * 2),
      b: player((i % 3) * 2 + 1),
      scoreA: i < 2 ? [52, 36][i] : 51 + i,
      scoreB: i < 2 ? [21, 42][i] : 39,
      date: day,
      mode: ['标准', '专业', '练习'][i % 3],
      status: i < 2 ? '进行中' : '已结束',
    }),
  )
  add('rules', 'snooker', { pro: preset[0], standard: preset[1], practice: preset[2] })
  add('retention', 'video', { full: 30, shot: 30, clip: 90 })
  ;[
    [8126, 0, 0, '09:40', '录制中'],
    [8126, 1, 0, '09:38', '可播放', 3, 18, 'pink'],
    [8126, 1, 0, '09:35', '可播放', 3, 17, 'red'],
    [8125, 1, 0, '09:16', '生成中', 1, 12],
    [8124, 0, 1, '20:18', '可播放'],
    [8123, 2, 2, '18:26', '可播放'],
    [8122, 2, 3, '14:52', '生成失败'],
    [8118, 1, 6, '19:12', '可播放', 2, 8, 'brown'],
    [8111, 0, 12, '15:04', '可播放'],
    [8104, 0, 95, '11:42', '已清理'],
  ].forEach(([n, t, age, time, status, frame = 0, shot = 0, color]) => {
    add('videos', 'REC' + n + (shot ? '-' + frame + '-' + shot : ''), {
      matchId: 'M' + n,
      frame,
      shot,
      status,
      type: ['全场录像', '单杆视频', '精彩集锦'][t],
      time: date(age) + ' ' + time + ':00',
      url: status === '可播放' ? './demo/sample-' + (color ? 'replay-' + color : 'match') + '.mp4' : '',
      error: status === '生成失败' ? '合成时缺少关键帧（演示数据）' : '',
    })
  })
  add('corrections', 'CR1', {
    matchId: 'M8126',
    event: '第16杆',
    original: '犯规',
    requested: '有效进球',
    decision: '',
    final: '',
    note: '',
    status: '待复核',
  })
  add('corrections', 'CR2', {
    matchId: 'M8124',
    event: '第28杆',
    original: '黑球',
    requested: '粉球',
    decision: '同意更正',
    final: '粉球',
    note: '已核对录像',
    status: '已复核',
  })
  ;['识别错误', '判罚错误', '计分错误', '球权错误'].forEach((name, i) => {
    add('categories', 'CT' + i, {
      name,
      sort: i + 1,
      status: '已启用',
      description: [
        '球种、落袋或台面识别有误',
        '犯规判定或罚分值有误',
        '漏记或重复计分',
        '击球方或换手顺序有误',
      ][i],
    })
    const u = db.players[[7, 6, 1, 2][i]]
    add('feedback', 'FH-' + (1200 - i), {
      clubId: c([0, 0, 1, 2][i]),
      duel: ['林远 vs 陈嘉宁', '陈嘉宁 vs 周予安', '徐洋 vs 林川', ''][i],
      score: ['58 : 55', '36 : 42', '24 : 16', ''][i],
      shotInfo: ['粉球入袋 · +6 分', '犯规 · 对手加 4 分', '红球未计分', ''][i],
      evidence: '',
      matchUrl: i === 3 ? '' : './demo/sample-match.mp4',
      shotClips: [['brown', 'pink', 'red'], ['red', 'brown', 'pink'], ['pink', 'red', 'brown'], []][
        i
      ].map((color, j) => ({
        frame: [3, 1, 2][i],
        shot: [17, 11, 8][i] + j,
        url: './demo/sample-replay-' + color + '.mp4',
      })),
      reply: i === 3 ? '已核对第 8 杆。对方选择让犯规方继续击球，因此本杆没有换手。' : '',
      sentAt: i === 3 ? date(i) + ' 10:10:00' : '',
      user: u.name,
      userId: u.id,
      type: name,
      matchId: 'M' + [8126, 8125, 8123, 8118][i],
      frame: [3, 1, 2, 2][i],
      shot: [18, 12, 9, 8][i],
      time: date(i) + ' 09:41:00',
      status: i < 2 ? '待处理' : '已处理',
      decision: i < 2 ? '' : i === 2 ? '确认有误' : '维持原判',
      basis: i < 2 ? '' : i === 2 ? '红球有效落袋，漏记 1 分' : '对方要求犯规方继续击球',
      result: i < 2 ? '' : i === 2 ? '已补记 1 分' : '本杆无需换手',
      resolvedAt: i < 2 ? '' : date(i) + ' 10:00:00',
    })
  })
  ;['录像服务', '计分服务', '平台服务器'].forEach((name, i) =>
    add('services', 'SV' + i, {
      name,
      type: i === 2 ? '基础设施' : '应用服务',
      heartbeat: now(),
      status: '在线',
    }),
  )
  ;[0, 1].forEach((i) => {
    add('reports', 'R' + i, {
      deviceId: db.devices[i].id,
      date: date(1),
      vision: '正常',
      storage: i ? '空间不足' : '正常',
      freeMb: i ? 32768 : 0,
      binding: 1,
      status: i ? '预警' : '已通过',
    })
    add('alerts', 'AL' + i, {
      source: i ? 'S8-260102' : 'S8-260201',
      clubId: c(i ? 0 : 1),
      type: i ? '存储' : '离线',
      reason: i ? '剩余空间 32 GB' : '主机心跳超时',
      time: now(),
      status: '待处理',
    })
    add('notifications', 'N' + i, {
      condition: i ? '存储不足' : '主机离线',
      recipient: i ? '周明' : '赵宁',
      channel: i ? '站内信' : '短信',
      threshold: i ? 50 : 5,
      status: '已启用',
    })
    add('diagnostics', 'L' + i, {
      source: i ? '云端' : '主机',
      ref: i ? 'M8123' : 'S8-260201',
      event: i ? '事件序号不连续' : '心跳超时',
      time: now(),
      status: '异常',
      advice: i ? '核对场次击球记录和云端上报顺序' : '请检查主机电源、网线和心跳上报',
    })
    add('rivals', 'VS' + i, {
      a: i ? 'P1028' : 'P1026',
      b: i ? 'P1026' : 'P1027',
      wins: i ? 3 : 7,
      losses: i ? 5 : 5,
    })
    add('annual', 'YEAR' + i, {
      year: Number(day.slice(0, 4)) - 1 + i,
      scope: '全平台',
      threshold: 20,
      metric: i ? '胜率' : '单杆最高',
      status: i ? '草稿' : '已发布',
    })
    add('notices', 'NEWS' + i, {
      title: i ? '新版上线' : '系统维护通知',
      audience: i ? '全部球员' : '全部球房',
      actor: '沈欣',
      content: i ? '已支持生成个人集锦' : '周三凌晨三点进行例行维护',
      status: i ? '已发布' : '草稿',
    })
    add('deliveries', 'SYNC' + i, {
      clubId: c(0),
      deviceId: db.devices[i].id,
      adId: 'AD1',
      status: i ? '同步失败' : '已同步',
      attempts: [
        {
          time: now(),
          action: '首次同步',
          result: i ? '同步失败' : '已同步',
          reason: i ? '电视端未在规定时间内确认接收' : '',
        },
      ],
    })
    add('packages', 'PK' + i, {
      name: i ? '精彩集锦' : '录像月卡',
      price: i ? 990 : 2990,
      days: i ? 7 : 30,
      content: i ? '集锦下载' : '全场回看',
      status: '已发布',
    })
  })
  add('ads', 'AD1', {
    name: '球房开放日',
    url: './demo/hall.png',
    fileName: 'hall.png',
    mime: 'image/png',
    clubIds: [c(0)],
    end: date(-14) + ' 23:59',
    status: '投放中',
  })
  ;[2990, 990, 2490].forEach((cents, i) =>
    add('purchases', 'DD' + (816 - i), {
      userId: player(i),
      product: db.packages[i % 2].name,
      cents,
      method: '微信支付',
      status: i === 2 ? '待核对' : '已支付',
    }),
  )
  add('refunds', 'TK128', {
    purchaseId: 'DD815',
    cents: 990,
    reason: '重复购买',
    note: '',
    status: '待审核',
  })
  ;[221140, 185280, 17900].forEach((cents, i) =>
    add('shares', 'BILL' + i, {
      clubId: c(i % 2),
      period: period(i === 2 ? 2 : 1),
      count: [86, 72, 10][i],
      cents,
      base: i === 1 ? null : 100,
      rate: i === 1 ? null : 100,
      custom: false,
      questions: i
        ? []
        : [{ time: date(1) + ' 16:10:00', repliedAt: '', question: '请核对本期分润比例。', reply: '' }],
      confirmed: i === 2 ? date(1) : '',
      settled: '',
      status: i === 2 ? '已核对' : i ? '待分润' : '待对账',
    }),
  )
  ;[
    [6, 7, 1, '待处理'],
    [0, 1, 0, '待赴约'],
    [3, 5, 3, '已拒绝'],
    [1, 3, 2, '已完成'],
  ].forEach(([host, guest, venue, status], i) =>
    add('invites', 'INV' + i, {
      host: player(host),
      guest: player(guest),
      clubId: c(venue),
      status,
      time: date(i) + ' 19:00',
    }),
  )
  add('complaints', 'FK1', {
    userId: player(2),
    clubId: c(3),
    type: '爽约',
    content: '对方未按时到店',
    reply: '',
    status: '待回复',
  })
  return db
}
