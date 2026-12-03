/**
 * 本地自选股盯盘看板 HTTP 客户端 + 可选拉起 Flask。
 * 默认 http://127.0.0.1:5000；看板源码目录由 KANBAN_HOME 指定。
 */

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const DEFAULT_PORT = 5000
const DEFAULT_HOST = '127.0.0.1'

const LIB_DIR = path.dirname(fileURLToPath(import.meta.url))
const PACKAGE_ROOT = path.resolve(LIB_DIR, '..')

/** 解析看板 Python 工程目录（含 app.py） */
export function resolveKanbanHome() {
  const env = (process.env.KANBAN_HOME || '').trim()
  if (env && fs.existsSync(path.join(env, 'app.py'))) return path.resolve(env)

  const rootEnv = (process.env.SMART_QUANT_ROOT || '').trim()
  if (rootEnv) {
    const p = path.join(rootEnv, 'kanban')
    if (fs.existsSync(path.join(p, 'app.py'))) return path.resolve(p)
  }

  // 本仓库：dsh-plugin-kanban 与 kanban 同级
  const sibling = path.resolve(PACKAGE_ROOT, '..', 'kanban')
  if (fs.existsSync(path.join(sibling, 'app.py'))) return sibling

  const winDefault = 'D:\\trae_projects\\smart_quant\\kanban'
  if (fs.existsSync(path.join(winDefault, 'app.py'))) return winDefault

  return ''
}

export function baseUrl() {
  const fromEnv = (process.env.KANBAN_URL || '').trim().replace(/\/$/, '')
  if (fromEnv) return fromEnv
  const host = (process.env.KANBAN_HOST || DEFAULT_HOST).trim() || DEFAULT_HOST
  const port = Number(process.env.KANBAN_PORT || DEFAULT_PORT) || DEFAULT_PORT
  return `http://${host}:${port}`
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

async function tcpOpen(host, port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const sock = net.connect({ host, port }, () => {
      sock.end()
      resolve(true)
    })
    sock.on('error', () => resolve(false))
    sock.setTimeout(timeoutMs, () => {
      sock.destroy()
      resolve(false)
    })
  })
}

function parseHostPort(url) {
  try {
    const u = new URL(url)
    return { host: u.hostname || DEFAULT_HOST, port: Number(u.port) || DEFAULT_PORT }
  } catch {
    return { host: DEFAULT_HOST, port: DEFAULT_PORT }
  }
}

export async function api(pathname, { method = 'GET', body, timeoutMs = 20000 } = {}) {
  const url = `${baseUrl()}${pathname.startsWith('/') ? pathname : `/${pathname}`}`
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const init = {
      method,
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    }
    if (body !== undefined) {
      init.headers['Content-Type'] = 'application/json; charset=utf-8'
      init.body = typeof body === 'string' ? body : JSON.stringify(body)
    }
    const res = await fetch(url, init)
    const text = await res.text()
    let data
    try {
      data = text ? JSON.parse(text) : {}
    } catch {
      data = { raw: text }
    }
    if (!res.ok) {
      const msg = data.error || data.message || `HTTP ${res.status}`
      const err = new Error(msg)
      err.status = res.status
      err.data = data
      throw err
    }
    return data
  } finally {
    clearTimeout(t)
  }
}

async function spawnBoard(home) {
  if (!home) {
    throw new Error(
      '未找到看板源码。请设置环境变量 KANBAN_HOME 指向含 app.py 的目录（如 D:\\trae_projects\\smart_quant\\kanban）',
    )
  }
  const isWin = process.platform === 'win32'
  const cmd = isWin ? 'py' : 'python3'
  const args = isWin ? ['-3', 'app.py'] : ['app.py']
  const child = spawn(cmd, args, {
    cwd: home,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    env: {
      ...process.env,
      PYTHONIOENCODING: 'utf-8',
      PYTHONUTF8: '1',
    },
  })
  child.unref()
  return child.pid
}

/** 探测并必要时拉起看板；返回 { url, home, started, pid? } */
export async function ensureBoard({ start = true } = {}) {
  const url = baseUrl()
  const { host, port } = parseHostPort(url)
  const home = resolveKanbanHome()
  const up = await tcpOpen(host, port)
  if (up) {
    try {
      await api('/api/holdings', { timeoutMs: 5000 })
      return { url, home, started: false, ok: true }
    } catch {
      // 端口占用但不是看板
    }
  }
  if (!start) {
    return { url, home, started: false, ok: false, error: `看板未响应 ${url}` }
  }
  const pid = await spawnBoard(home)
  for (let i = 0; i < 30; i++) {
    await sleep(500)
    if (await tcpOpen(host, port)) {
      try {
        await api('/api/holdings', { timeoutMs: 8000 })
        return { url, home, started: true, pid, ok: true }
      } catch {
        /* keep waiting */
      }
    }
  }
  return {
    url,
    home,
    started: true,
    pid,
    ok: false,
    error: `已尝试启动（pid=${pid}）但仍无法连接 ${url}，请本机手动运行 py -3 app.py`,
  }
}
