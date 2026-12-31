export const statuses = ['离线', '异常', '预警', '待巡检', '正常']
export function inspection(db, d) {
  const report = db.reports
    .filter((r) => r.deviceId === d.id && r.binding === d.binding)
    .sort((a, b) => b.date.localeCompare(a.date))[0]
  const offline = d.network === '离线',
    ready = d.network === '在线' && d.inspectionReady && !d.disabled
  const base = ready ? '正常' : '待巡检'
  const measured = !offline && report,
    issues = measured && report.status === '预警'
  const items = [
    ['电视输出', base, ready ? '信号正常' : ''],
    [
      measured ? '视觉检测' : '摄像头取流',
      issues && report.vision !== '正常' ? '异常' : measured ? '正常' : base,
      measured ? (report.status === '已复检' ? '已复检' : report.vision) : ready ? '画面连续' : '',
    ],
    ['识别与记分', base, ready ? '服务正常' : ''],
    [
      '平台连接',
      offline ? '离线' : d.network === '在线' ? '正常' : '待巡检',
      offline ? '检查主机电源和网络' : d.heartbeat,
    ],
    [
      '录像存储',
      issues && report.storage !== '正常' ? '预警' : measured ? '正常' : base,
      measured
        ? report.status === '已复检'
          ? '已复检'
          : report.storage +
            (report.freeMb ? ' · 剩余 ' + (report.freeMb / 1024).toFixed(2) + ' GB' : '')
        : ready
          ? '可正常写入'
          : '',
    ],
  ]
  return { ...d, items, report, status: statuses.find((s) => items.some((it) => it[1] === s)) }
}
