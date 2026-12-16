import type { IncomingMessage } from 'http'
import { WebSocket as NodeWebSocket, type RawData, type WebSocketServer } from 'ws'
import { getWsProxyAgent } from '../shared/proxyAgent'
import { attachWebSocketHeartbeat } from '../shared/wsHeartbeat'
import { SAFE_STORAGE_PLACEHOLDER } from '../shared/credentialHeaderPolicy'
import { readSafeStorageValue } from './safeStorageStore'

const SONIOX_WEBSOCKET_URL = 'wss://stt-rt.soniox.com/transcribe-websocket'

function rewriteSonioxConfig(raw: RawData): RawData {
  const text = raw.toString()
  try {
    const message = JSON.parse(text) as Record<string, unknown>
    if (message.api_key === SAFE_STORAGE_PLACEHOLDER) {
      const secret = readSafeStorageValue('provider_secret_soniox')
      if (secret) {
        message.api_key = secret
        return Buffer.from(JSON.stringify(message), 'utf8')
      }
    }
  } catch {
    // Non-JSON first frame: forward unchanged so Soniox can report the error.
  }
  return raw
}

/**
 * Local WS relay for Soniox realtime. Soniox authenticates in the first JSON
 * frame, not in an HTTP header, so the vault placeholder is replaced here with
 * the main-process secret before forwarding to the upstream socket.
 */
export function attachSonioxProxyServer(clientWss: WebSocketServer): void {
  clientWss.on('connection', (clientWs, _req: IncomingMessage) => {
    console.log('[SonioxProxy] 新客户端连接')
    const agent = getWsProxyAgent()
    const upstream = new NodeWebSocket(SONIOX_WEBSOCKET_URL, {
      agent,
      headers: { 'User-Agent': 'DeLive/1.0' },
    })
    attachWebSocketHeartbeat(upstream, () => console.warn('[SonioxProxy] 上游心跳超时'))

    const pending: Array<{ data: RawData; binary: boolean }> = []
    let firstMessage = true
    let clientClosed = false

    const sendUpstream = (data: RawData, binary: boolean): void => {
      if (upstream.readyState === NodeWebSocket.OPEN) {
        upstream.send(data, { binary })
      } else {
        pending.push({ data, binary })
      }
    }

    clientWs.on('message', (data, isBinary) => {
      if (clientClosed) return
      if (firstMessage && !isBinary) {
        firstMessage = false
        sendUpstream(rewriteSonioxConfig(data), false)
        return
      }
      sendUpstream(data, isBinary)
    })

    upstream.on('open', () => {
      for (const item of pending.splice(0)) upstream.send(item.data, { binary: item.binary })
    })

    upstream.on('message', (data, isBinary) => {
      if (clientWs.readyState === NodeWebSocket.OPEN) clientWs.send(data, { binary: isBinary })
    })

    upstream.on('error', (error) => {
      console.error('[SonioxProxy] 上游错误:', error)
      if (clientWs.readyState === NodeWebSocket.OPEN) clientWs.close(1011, 'upstream error')
    })

    upstream.on('close', (code, reason) => {
      if (clientWs.readyState === NodeWebSocket.OPEN) clientWs.close(code || 1000, reason.toString())
    })

    clientWs.on('close', () => {
      clientClosed = true
      pending.length = 0
      if (upstream.readyState === NodeWebSocket.OPEN || upstream.readyState === NodeWebSocket.CONNECTING) {
        upstream.close()
      }
    })

    clientWs.on('error', (error) => {
      console.error('[SonioxProxy] 客户端错误:', error)
      clientClosed = true
      upstream.close()
    })
  })
}
