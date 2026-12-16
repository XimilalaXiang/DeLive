import { createServer, type IncomingMessage, type Server } from 'http'
import { createServer as createNetServer } from 'net'
import type { Duplex } from 'stream'
import { URL } from 'url'
import { WebSocketServer } from 'ws'
import { isAllowedAppOrigin, isLoopbackHostHeader } from '../shared/localApiGuard'
import { attachVolcProxyServer } from '../shared/volcProxyCore'
import { attachMistralProxyServer } from '../shared/mistralProxyCore'
import { attachDeepgramProxyServer } from '../shared/deepgramProxyCore'
import { attachAssemblyAIProxyServer } from '../shared/assemblyaiProxyCore'
import { attachElevenLabsProxyServer } from '../shared/elevenlabsProxyCore'
import { attachGladiaProxyServer } from '../shared/gladiaProxyCore'
import { attachSixtydbProxyServer } from '../shared/sixtydbProxyCore'
import { attachSonioxProxyServer } from './sonioxProxyCore'
import { readSafeStorageValue } from './safeStorageStore'
import { SAFE_STORAGE_PLACEHOLDER } from '../shared/credentialHeaderPolicy'

const DEFAULT_PORT = 23456
const FALLBACK_PORTS = [23456, 23457, 23458, 23459, 23460]

// Only this machine may connect. Binding to every interface exposed the
// proxies and the Open API to anyone on the same network.
const LISTEN_HOST = '127.0.0.1'

let actualProxyPort = DEFAULT_PORT

type UpgradeHandler = (request: IncomingMessage, socket: Duplex, head: Buffer) => void


const PROXY_AUTH_PROTOCOL_PREFIX = 'delive-auth.'
const PROXY_PROVIDER_PROTOCOL_PREFIX = 'delive-provider.'
const PROXY_SECRET_QUERY_KEYS = ['apiKey', 'appKey', 'accessKey'] as const
const PROXY_PROVIDER_PATH_VENDORS: Record<string, string> = {
  '/ws/volc': 'volc',
  '/ws/mistral': 'mistral',
  '/ws/deepgram': 'deepgram',
  '/ws/assemblyai': 'assemblyai',
  '/ws/elevenlabs': 'elevenlabs',
  '/ws/gladia': 'gladia',
  '/ws/sixtydb': 'sixtydb',
  '/ws/soniox': 'soniox',
}
const PROXY_PROVIDER_SECRET_FIELDS: Record<string, readonly string[]> = {
  volc: ['appKey', 'accessKey'],
}

/**
 * Sensitive provider credentials travel in a WebSocket subprotocol instead of
 * the URL query. The first subprotocol (`delive-v1`) is selected by the ws
 * server for the handshake response, so the auth token is never echoed back.
 */
function applyProxyAuthFromSubprotocol(request: IncomingMessage): void {
  const header = request.headers['sec-websocket-protocol']
  if (!header) return
  const protocols = String(header).split(',').map((value) => value.trim())
  const url = new URL(request.url || '', 'http://localhost')
  const providerProtocol = protocols.find((value) => value.startsWith(PROXY_PROVIDER_PROTOCOL_PREFIX))
  const providerVendor = providerProtocol?.slice(PROXY_PROVIDER_PROTOCOL_PREFIX.length)
  if (providerVendor && PROXY_PROVIDER_PATH_VENDORS[url.pathname] === providerVendor) {
    const fields = PROXY_PROVIDER_SECRET_FIELDS[providerVendor] ?? ['apiKey']
    for (const field of fields) {
      const secretKey = field === 'apiKey'
        ? `provider_secret_${providerVendor}`
        : `provider_secret_${providerVendor}_${field}`
      const secret = readSafeStorageValue(secretKey)
      if (secret) url.searchParams.set(field, secret)
    }
    request.url = `${url.pathname}${url.search}`
  }

  const authProtocol = protocols.find((value) => value.startsWith(PROXY_AUTH_PROTOCOL_PREFIX))
  if (!authProtocol) return
  try {
    const payload = authProtocol.slice(PROXY_AUTH_PROTOCOL_PREFIX.length)
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>
    const vendor = PROXY_PROVIDER_PATH_VENDORS[url.pathname]
    for (const key of PROXY_SECRET_QUERY_KEYS) {
      const value = parsed[key]
      if (typeof value !== 'string' || value.length === 0) continue
      if (value === SAFE_STORAGE_PLACEHOLDER && vendor) {
        const secretKey = key === 'apiKey' ? `provider_secret_${vendor}` : `provider_secret_${vendor}_${key}`
        const secret = readSafeStorageValue(secretKey)
        if (secret) url.searchParams.set(key, secret)
        continue
      }
      url.searchParams.set(key, value)
    }
    request.url = `${url.pathname}${url.search}`
  } catch {
    // Malformed auth protocol: cores will report the missing credential themselves.
  }
}

const upgradeRoutes = new WeakMap<Server, Map<string, UpgradeHandler>>()

/**
 * Routes WebSocket upgrades for `pathname` on `server`. All routes share one
 * 'upgrade' listener, which first refuses non-local hosts and web-page
 * origins, and refuses an unknown path only after every route (including
 * /ws/live, added by apiServer) has been checked.
 */
export function registerUpgradeRoute(
  server: Server,
  pathname: string,
  target: WebSocketServer | UpgradeHandler,
): void {
  let routes = upgradeRoutes.get(server)
  if (!routes) {
    const table = new Map<string, UpgradeHandler>()
    routes = table
    upgradeRoutes.set(server, table)
    server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
      // WebSockets are not covered by CORS: without the Origin check any web
      // page could use the proxies or subscribe to /ws/live.
      if (!isLoopbackHostHeader(request.headers.host) || !isAllowedAppOrigin(request.headers.origin)) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n')
        socket.destroy()
        return
      }
      const { pathname: requestPath } = new URL(request.url || '', 'http://localhost')
      const handler = table.get(requestPath)
      if (handler) {
        applyProxyAuthFromSubprotocol(request)
        handler(request, socket, head)
      } else {
        socket.destroy()
      }
    })
  }

  const handler: UpgradeHandler = typeof target === 'function'
    ? target
    : (request, socket, head) => {
        target.handleUpgrade(request, socket, head, (ws) => {
          target.emit('connection', ws, request)
        })
      }
  routes.set(pathname, handler)
}

export function getProxyPort(): number {
  return actualProxyPort
}

function tryListen(server: Server, port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const onError = (error: NodeJS.ErrnoException) => {
      server.removeListener('listening', onListening)
      reject(error)
    }
    const onListening = () => {
      server.removeListener('error', onError)
      resolve(port)
    }
    server.once('error', onError)
    server.once('listening', onListening)
    server.listen(port, LISTEN_HOST)
  })
}

/**
 * `localhost` may resolve to ::1 first (Node's default resolver, some
 * systems' Chromium), so also accept connections on the IPv6 loopback and
 * hand them to the same HTTP server. Skipped quietly if IPv6 is unavailable.
 */
function listenOnIpv6Loopback(server: Server, port: number): void {
  const mirror = createNetServer((socket) => {
    server.emit('connection', socket)
  })
  mirror.on('error', (error: NodeJS.ErrnoException) => {
    console.warn(`[Proxy] 未能在 [::1]:${port} 监听 (${error.code ?? error.message})，仅使用 127.0.0.1`)
  })
  mirror.listen(port, '::1')
  server.on('close', () => mirror.close())
}

export async function startVolcProxyServer(): Promise<{ server: Server; port: number }> {
  const server = createServer()

  const volcWss = new WebSocketServer({ noServer: true })
  attachVolcProxyServer(volcWss)

  const mistralWss = new WebSocketServer({ noServer: true })
  attachMistralProxyServer(mistralWss)

  const deepgramWss = new WebSocketServer({ noServer: true })
  attachDeepgramProxyServer(deepgramWss)

  const assemblyaiWss = new WebSocketServer({ noServer: true })
  attachAssemblyAIProxyServer(assemblyaiWss)

  const elevenlabsWss = new WebSocketServer({ noServer: true })
  attachElevenLabsProxyServer(elevenlabsWss)

  const gladiaWss = new WebSocketServer({ noServer: true })
  attachGladiaProxyServer(gladiaWss)

  const sixtydbWss = new WebSocketServer({ noServer: true })
  attachSixtydbProxyServer(sixtydbWss)

  const sonioxWss = new WebSocketServer({ noServer: true })
  attachSonioxProxyServer(sonioxWss)

  registerUpgradeRoute(server, '/ws/volc', volcWss)
  registerUpgradeRoute(server, '/ws/mistral', mistralWss)
  registerUpgradeRoute(server, '/ws/deepgram', deepgramWss)
  registerUpgradeRoute(server, '/ws/assemblyai', assemblyaiWss)
  registerUpgradeRoute(server, '/ws/elevenlabs', elevenlabsWss)
  registerUpgradeRoute(server, '/ws/gladia', gladiaWss)
  registerUpgradeRoute(server, '/ws/sixtydb', sixtydbWss)
  registerUpgradeRoute(server, '/ws/soniox', sonioxWss)

  let boundPort: number | null = null
  for (const port of FALLBACK_PORTS) {
    try {
      boundPort = await tryListen(server, port)
      break
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code === 'EADDRINUSE') {
        console.warn(`[Proxy] 端口 ${port} 已被占用，尝试下一个...`)
      } else {
        console.error(`[Proxy] 端口 ${port} 绑定失败:`, err)
      }
    }
  }

  if (boundPort == null) {
    // All preferred ports are taken: let the OS pick a free one. The renderer
    // reads the real port over IPC, so only external MCP/API clients need to
    // look up the new port in Settings.
    console.warn('[Proxy] 候选端口 (23456-23460) 均不可用，改用系统分配的空闲端口')
    await tryListen(server, 0)
    const address = server.address()
    if (!address || typeof address === 'string') {
      throw new Error('代理服务器无法获取监听端口')
    }
    boundPort = address.port
  }

  actualProxyPort = boundPort
  listenOnIpv6Loopback(server, boundPort)
  console.log(`[Proxy] 内置代理服务器已启动: http://${LISTEN_HOST}:${boundPort}`)

  server.on('error', (error: NodeJS.ErrnoException) => {
    console.error('[Proxy] 服务器运行时错误:', error)
  })

  return { server, port: boundPort }
}
