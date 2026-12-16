import { BaseASRProvider } from './base'
import type { ProviderConfig } from '../types/asr'
import { getProxyWsUrl } from '../utils/proxyUrl'
import { connectProxyWebSocket, type ProxyAuthSecrets } from '../utils/proxyAuth'

export interface ProxyConnectOptions {
  config: ProviderConfig
  /** Local proxy path, e.g. /ws/deepgram. */
  path: string
  params: URLSearchParams
  secrets: ProxyAuthSecrets
}

/**
 * Shared base for providers that talk to a cloud vendor through the local
 * WebSocket proxy. The base owns the socket lifecycle, JSON ready/partial/
 * final/error dispatch and audio sending; providers only build their proxy
 * params and handle vendor-specific extra messages.
 */
export abstract class ProxyWebSocketProvider extends BaseASRProvider {
  protected ws: WebSocket | null = null
  protected wsReady = false

  protected createProxySocket(
    proxyBaseUrl: string,
    params: URLSearchParams,
    secrets: ProxyAuthSecrets,
  ): WebSocket {
    return connectProxyWebSocket(proxyBaseUrl, params, secrets)
  }

  protected async connectProxy(options: ProxyConnectOptions): Promise<void> {
    const { config, path, params, secrets } = options
    this._config = config
    this.setState('connecting')
    const proxyBaseUrl = await getProxyWsUrl(path)

    return new Promise((resolve, reject) => {
      let settled = false
      try {
        console.log(`[${this.id}] 连接到代理服务器...`)
        this.ws = this.createProxySocket(proxyBaseUrl, params, secrets)

        this.ws.onopen = () => {
          console.log(`[${this.id}] 代理连接已建立，等待就绪...`)
        }

        this.ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data) as Record<string, unknown>
            switch (msg.type) {
              case 'ready':
                console.log(`[${this.id}] 已就绪`)
                this.wsReady = true
                this.setState('connected')
                settled = true
                resolve()
                break
              case 'partial':
                if (typeof msg.text === 'string' && msg.text) {
                  this.emitPartial(msg.text)
                }
                break
              case 'final':
                this.emitFinal(typeof msg.text === 'string' ? msg.text : '')
                this.emitFinished()
                break
              case 'error':
                console.error(`[${this.id}] 服务器错误:`, msg.message)
                this.emitError(this.createError(
                  'SERVER_ERROR',
                  typeof msg.message === 'string' && msg.message ? msg.message : '服务器错误',
                ))
                break
              default:
                this.handleExtraProxyMessage(msg)
                break
            }
          } catch (error) {
            console.error(`[${this.id}] 解析消息失败:`, error)
          }
        }

        this.ws.onerror = (error) => {
          console.error(`[${this.id}] WebSocket 错误:`, error)
          this.emitError(this.createError('WEBSOCKET_ERROR', 'WebSocket 连接错误，请确保应用代理已启动'))
          if (!settled) {
            settled = true
            reject(new Error('WebSocket 连接错误'))
          }
        }

        this.ws.onclose = (event) => {
          console.log(`[${this.id}] WebSocket 关闭:`, event.code, event.reason)
          this.wsReady = false
          this.setState('idle')
          if (!settled) {
            settled = true
            reject(new Error(`代理连接已关闭 (${event.code})`))
          }
        }
      } catch (error) {
        console.error(`[${this.id}] 连接失败:`, error)
        this.emitError(this.createError('CONNECTION_ERROR', '连接失败'))
        if (!settled) {
          settled = true
          reject(error)
        }
      }
    })
  }

  /** Hook for vendor-specific message types beyond ready/partial/final/error. */
  protected handleExtraProxyMessage(_msg: Record<string, unknown>): void {
    // Vendor-specific messages are ignored by default.
  }

  /** Message sent before graceful close; override for a different end frame. */
  protected getAudioEndMessage(): Record<string, unknown> | null {
    return { type: 'audio_end' }
  }

  async disconnect(): Promise<void> {
    console.log(`[${this.id}] 断开连接...`)
    const endMessage = this.getAudioEndMessage()
    if (this.ws && this.wsReady && endMessage) {
      this.ws.send(JSON.stringify(endMessage))
    }

    await new Promise((resolve) => setTimeout(resolve, 500))

    if (this.ws) {
      this.ws.close(1000, 'disconnect')
      this.ws = null
    }

    this.wsReady = false
    this.setState('idle')
  }

  sendAudio(data: Blob | ArrayBuffer): void {
    if (!this.ws || !this.wsReady) {
      console.warn(`[${this.id}] WebSocket 未就绪，无法发送音频`)
      return
    }

    this.setState('recording')
    if (data instanceof Blob) {
      data.arrayBuffer().then((buffer) => {
        this.ws?.send(buffer)
      })
    } else {
      this.ws.send(data)
    }
  }
}
