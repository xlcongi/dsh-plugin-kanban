/**
 * DSH 自选股盯盘看板插件
 * 工具：kanban_open / kanban_summary / kanban_holdings_get /
 *       kanban_holdings_set / kanban_holdings_import / kanban_refresh
 * 对接本地 Flask :5000；只读公开行情，不下单。非投资建议。
 */

import { defineTool } from '@deepseek-ai/dsh-tools'
import { api, baseUrl, ensureBoard, resolveKanbanHome } from './lib/client.js'
import { formatHoldingsCard, formatSummaryCard } from './lib/format.js'

export const name = '@xlcongi/dsh-plugin-kanban'
export const inject = ['tools']

function textCard(text) {
  return [{ type: 'text', text }]
}

/** cash 未传时保留现有值，禁止隐式写成 0。 */
async function resolveCashOrPreserve(argsCash) {
  if (argsCash != null && argsCash !== '') {
    const cash = Number(argsCash)
    if (!Number.isFinite(cash) || cash < 0) {
      throw new Error('cash 必须是非负数字')
    }
    return { cash, preserved: false }
  }
  const cur = await api('/api/holdings', { timeoutMs: 15000 })
  const cash = Number(cur.cash)
  if (!Number.isFinite(cash)) {
    throw new Error('无法读取现有现金，请显式传入 cash')
  }
  return { cash, preserved: true }
}

export function apply(ctx) {
  ctx.effect(() =>
    ctx.tools.register(
      defineTool({
        name: 'kanban_open',
        description:
          '打开/启动本地自选股盯盘看板（默认 http://127.0.0.1:5000）。未运行时尝试 py -3 app.py。需本机 kanban 源码或 KANBAN_HOME。非投资建议。',
        parameters: {
          start: {
            type: 'boolean',
            description: '未运行时是否自动启动，默认 true',
          },
        },
        output: {
          schema: { type: 'object', additionalProperties: true },
          render: (_args, value) => textCard(value.card),
        },
        async execute(args) {
          const start = args.start !== false
          const st = await ensureBoard({ start })
          const card = st.ok
            ? [
                `【看板】已就绪 ${st.url}`,
                st.started ? `本次已自动启动（pid=${st.pid || '-'}）` : '进程已在运行',
                st.home ? `源码目录 ${st.home}` : '未解析到 KANBAN_HOME（仅 HTTP）',
                '浏览器打开上述地址即可盯盘。非投资建议。',
              ].join('\n')
            : [
                `【看板】未能连接 ${st.url}`,
                st.error || '',
                `请设置 KANBAN_HOME 后手动：cd kanban && py -3 app.py`,
                `当前解析 home=${st.home || '(空)'}`,
              ].join('\n')
          return { ...st, card, 免责: '非投资建议' }
        },
      }),
    ),
  )

  ctx.effect(() =>
    ctx.tools.register(
      defineTool({
        name: 'kanban_summary',
        description:
          '拉取自选股盯盘看板实时汇总：总资产/市值/现金、当日与浮动盈亏、持仓明细摘要。默认 live=1。非投资建议。',
        parameters: {
          live: {
            type: 'boolean',
            description: '是否实时拉行情重算，默认 true',
          },
          ensure: {
            type: 'boolean',
            description: '未运行时是否先启动看板，默认 true',
          },
        },
        output: {
          schema: { type: 'object', additionalProperties: true },
          render: (_args, value) => textCard(value.card),
        },
        async execute(args) {
          if (args.ensure !== false) {
            const st = await ensureBoard({ start: true })
            if (!st.ok) throw new Error(st.error || `看板未就绪 ${baseUrl()}`)
          }
          const live = args.live !== false
          const report = await api(`/api/report?live=${live ? '1' : '0'}`, {
            timeoutMs: live ? 45000 : 15000,
          })
          const card = formatSummaryCard(report)
          return {
            updateTime: report.updateTime,
            tradeDate: report.tradeDate,
            summary: report.summary,
            positionCount: (report.positions || []).length,
            positions: (report.positions || []).map((p) => ({
              symbol: p.symbol,
              name: p.name,
              price: p.price,
              dayPnL: p.dayPnL,
              dayPct: p.dayPct,
              floatPnL: p.floatPnL,
              mv: p.mv,
            })),
            url: baseUrl(),
            card,
            免责: '非投资建议',
          }
        },
      }),
    ),
  )

  ctx.effect(() =>
    ctx.tools.register(
      defineTool({
        name: 'kanban_holdings_get',
        description: '读取看板当前持仓配置（现金 + positions）。非投资建议。',
        parameters: {
          ensure: {
            type: 'boolean',
            description: '未运行时是否先启动看板，默认 true',
          },
        },
        output: {
          schema: { type: 'object', additionalProperties: true },
          render: (_args, value) => textCard(value.card),
        },
        async execute(args) {
          if (args.ensure !== false) {
            const st = await ensureBoard({ start: true })
            if (!st.ok) throw new Error(st.error || `看板未就绪 ${baseUrl()}`)
          }
          const holdings = await api('/api/holdings')
          return {
            holdings,
            card: formatHoldingsCard(holdings),
            url: baseUrl(),
            免责: '非投资建议',
          }
        },
      }),
    ),
  )

  ctx.effect(() =>
    ctx.tools.register(
      defineTool({
        name: 'kanban_holdings_set',
        description:
          '手填保存持仓：positions 必填；cash 可选——省略则先读现有现金再保存，禁止隐式清零。保存后看板重算。非投资建议。',
        parameters: {
          cash: {
            type: 'number',
            description: '可用现金；省略则保留看板现有现金（不会写成 0）',
          },
          positions: {
            type: 'array',
            description: '持仓列表，每项含 symbol/shares/cost，可选 name、bucket',
            items: { type: 'object', additionalProperties: true },
          },
          positions_json: {
            type: 'string',
            description: '若不便传数组，可传 positions 的 JSON 字符串',
          },
          note: { type: 'string', description: '备注（可选）' },
        },
        output: {
          schema: { type: 'object', additionalProperties: true },
          render: (_args, value) => textCard(value.card),
        },
        async execute(args) {
          const st = await ensureBoard({ start: true })
          if (!st.ok) throw new Error(st.error || `看板未就绪 ${baseUrl()}`)

          let positions = args.positions
          if ((!positions || !positions.length) && args.positions_json) {
            positions = JSON.parse(args.positions_json)
          }
          if (!Array.isArray(positions)) {
            throw new Error('positions 必须是数组，或提供 positions_json')
          }
          const { cash, preserved } = await resolveCashOrPreserve(args.cash)
          const body = {
            cash,
            positions,
            note: args.note || (preserved ? 'DSH 插件手填保存（保留原现金）' : 'DSH 插件手填保存'),
          }
          const res = await api('/api/holdings', { method: 'POST', body, timeoutMs: 60000 })
          const holdings = res.holdings || body
          return {
            ok: !!res.ok,
            updateTime: res.updateTime,
            cashPreserved: preserved,
            holdings,
            card: [
              `【持仓已保存】${res.updateTime || ''}${preserved ? '｜现金已保留现有值' : ''}`,
              formatHoldingsCard(holdings),
            ].join('\n'),
            免责: '非投资建议',
          }
        },
      }),
    ),
  )

  ctx.effect(() =>
    ctx.tools.register(
      defineTool({
        name: 'kanban_holdings_import',
        description:
          '粘贴导入持仓：holdings_csv / holdings_json / settlement_csv（交割明细汇总）。merge=true 合并。非投资建议。',
        parameters: {
          text: { type: 'string', required: true, description: 'CSV 或 JSON 全文' },
          mode: {
            type: 'string',
            description: 'holdings_csv | holdings_json | settlement_csv，默认 holdings_csv',
          },
          merge: { type: 'boolean', description: '是否与现有持仓合并，默认 false' },
          cash: { type: 'number', description: '覆盖现金（可选）' },
        },
        output: {
          schema: { type: 'object', additionalProperties: true },
          render: (_args, value) => textCard(value.card),
        },
        async execute(args) {
          const st = await ensureBoard({ start: true })
          if (!st.ok) throw new Error(st.error || `看板未就绪 ${baseUrl()}`)
          const body = {
            text: args.text,
            mode: args.mode || 'holdings_csv',
            merge: !!args.merge,
          }
          if (args.cash != null) body.cash = Number(args.cash)
          const res = await api('/api/holdings/import', {
            method: 'POST',
            body,
            timeoutMs: 90000,
          })
          const holdings = res.holdings || {}
          const warn = (res.warnings || []).map((w) => `[提示] ${w}`)
          return {
            ok: !!res.ok,
            mode: res.mode,
            imported: res.imported,
            warnings: res.warnings || [],
            updateTime: res.updateTime,
            holdings,
            card: [
              `【持仓导入】mode=${res.mode} 解析 ${res.imported} 行｜${res.updateTime || ''}`,
              ...warn,
              formatHoldingsCard(holdings),
            ].join('\n'),
            免责: '非投资建议',
          }
        },
      }),
    ),
  )

  ctx.effect(() =>
    ctx.tools.register(
      defineTool({
        name: 'kanban_refresh',
        description:
          '触发看板全量刷新（写盘、网格 tick、K 线缓存）。日常盯盘用 kanban_summary 即可。非投资建议。',
        parameters: {},
        output: {
          schema: { type: 'object', additionalProperties: true },
          render: (_args, value) => textCard(value.card),
        },
        async execute() {
          const st = await ensureBoard({ start: true })
          if (!st.ok) throw new Error(st.error || `看板未就绪 ${baseUrl()}`)
          const res = await api('/api/refresh', { timeoutMs: 120000 })
          const home = resolveKanbanHome()
          return {
            ...res,
            url: baseUrl(),
            home,
            card: res.ok
              ? `【刷新完成】${res.updateTime || ''}\n看板 ${baseUrl()}\n非投资建议。`
              : `【刷新失败】${res.error || 'unknown'}\n非投资建议。`,
            免责: '非投资建议',
          }
        },
      }),
    ),
  )
}
