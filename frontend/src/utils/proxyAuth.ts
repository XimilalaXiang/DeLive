export const PROXY_SUBPROTOCOL = 'delive-v1'
export const PROXY_AUTH_PROTOCOL_PREFIX = 'delive-auth.'

export interface ProxyAuthSecrets {
  apiKey?: string
  appKey?: string
  accessKey?: string
}

export function encodeProxyAuthProtocol(secrets: ProxyAuthSecrets): string {
  const bytes = new TextEncoder().encode(JSON.stringify(secrets))
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  const encoded = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `${PROXY_AUTH_PROTOCOL_PREFIX}${encoded}`
}

export function connectProxyWebSocket(
  proxyBaseUrl: string,
  params: URLSearchParams,
  secrets: ProxyAuthSecrets,
): WebSocket {
  const query = new URLSearchParams(params)
  for (const key of ['apiKey', 'appKey', 'accessKey']) query.delete(key)
  const url = query.toString() ? `${proxyBaseUrl}?${query.toString()}` : proxyBaseUrl
  return new WebSocket(url, [PROXY_SUBPROTOCOL, encodeProxyAuthProtocol(secrets)])
}
