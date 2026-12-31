export function serialRange(start, end) {
  // 单台保留原编号，批量只递增末尾数字，前缀和补零格式取自起始编号。
  const range = start.match(/^(.*?\d)\s*(?:至|到|~|～)\s*(.*)$/)
  if (range) {
    if (end) return '已填写编号范围，请清空结束编号。'
    if (!range[2]) return '请补全结束编号。'
    ;[, start, end] = range
  }
  if (!end) return [start]
  const first = start.match(/^(.*?)(\d+)$/)
  const last = end.match(/^(.*?)(\d+)$/)
  if (!first || !last) return '批量登记时，起始和结束编号须以数字结尾。'
  const prefix = first[1]
  if (last[1] && last[1] !== prefix) return '起始和结束编号的前缀须一致。'
  const from = BigInt(first[2]),
    to = BigInt(last[2])
  if (from > to) return '结束编号不能小于起始编号。'
  const count = to - from + 1n
  if (count > 10000n) return '一次最多登记 10,000 台，请缩小编号范围。'
  const width = first[2].startsWith('0') ? first[2].length : 0
  if (last[2].startsWith('0') && last[2].length > Math.max(1, width))
    return '请保持起始和结束编号的补零位数一致。'
  if (prefix.length + last[2].length > 100) return '设备编号不能超过 100 个字符。'
  return Array.from(
    { length: Number(count) },
    (_, i) => prefix + String(from + BigInt(i)).padStart(width, '0'),
  )
}
