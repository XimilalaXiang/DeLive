import { BaseASRProvider } from './base'
import { connectProxyWebSocket, type ProxyAuthSecrets } from '../utils/proxyAuth'

/**
 * Shared base for providers that talk to a cloud vendor through the local
 * WebSocket proxy. Keeps the socket/ready state and the authenticated
 * subprotocol connection in one place; providers still own their vendor
 * message protocol.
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
}
