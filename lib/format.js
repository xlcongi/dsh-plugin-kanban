/** 文本卡片：A 股红涨绿跌语义仅用于展示，非投资建议。 */

function n(v, digits = 2) {
  const x = Number(v)
  if (!Number.isFinite(x)) return '-'
  return x.toLocaleString('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

function pct(v) {
  const x = Number(v)
  if (!Number.isFinite(x)) return '-'
  const s = x >= 0 ? '+' : ''
  return `${s}${x.toFixed(2)}%`
}

function money(v) {
  const x = Number(v)
  if (!Number.isFinite(x)) return '-'
  const s = x > 0 ? '+' : ''
  return `${s}${n(x)}`
}

export function formatSummaryCard(report) {
  const s = report.summary || {}
  const lines = [
    `【自选股盯盘】${report.updateTime || ''}  交易日 ${report.tradeDate || '-'}`,
    `总资产 ${n(s.totalAsset)}｜市值 ${n(s.totalMarketValue)}｜现金 ${n(s.cash)}`,
    `当日盈亏 ${money(s.totalDayPnL)}（${pct(s.totalDayPct)}）｜浮动盈亏 ${money(s.totalFloatPnL)}（${pct(s.totalFloatPct)}）`,
  ]
  if (report.error) lines.push(`注意：${report.error}`)
  const pos = Array.isArray(report.positions) ? report.positions : []
  const top = [...pos]
    .sort((a, b) => Math.abs(Number(b.dayPnL) || 0) - Math.abs(Number(a.dayPnL) || 0))
    .slice(0, 12)
  for (const p of top) {
    lines.push(
      `${p.symbol} ${p.name || ''} 现价 ${n(p.price, 3)} 当日 ${money(p.dayPnL)}(${pct(p.dayPct)}) 浮动 ${money(p.floatPnL)} 市值 ${n(p.mv)}`,
    )
  }
  if (pos.length > top.length) lines.push(`…其余 ${pos.length - top.length} 只已省略`)
  lines.push(report.disclaimer || '非投资建议。只读公开行情，不下单。')
  return lines.join('\n')
}

export function formatHoldingsCard(payload) {
  const positions = payload.positions || []
  const lines = [
    `【持仓配置】现金 ${n(payload.cash)}｜${positions.length} 只｜来源 ${payload.source || '-'}｜${payload.updated_at || payload.updateTime || ''}`,
  ]
  for (const p of positions.slice(0, 30)) {
    lines.push(
      `${p.symbol} ${p.name || ''} ${p.shares}股 成本 ${n(p.cost, 3)}${p.bucket ? ` [${p.bucket}]` : ''}`,
    )
  }
  if (positions.length > 30) lines.push(`…其余 ${positions.length - 30} 只已省略`)
  if (payload.note) lines.push(`备注：${payload.note}`)
  lines.push('非投资建议。')
  return lines.join('\n')
}
