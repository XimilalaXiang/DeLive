import { isSafeStorageActive, SAFE_STORAGE_PLACEHOLDER } from './settingsSecretFields'

export const PROXY_SUBPROTOCOL = 'delive-v1'
export const PROXY_AUTH_PROTOCOL_PREFIX = 'delive-auth.'
export const PROXY_PROVIDER_PROTOCOL_PREFIX = 'delive-provider.'

export interface ProxyConnectOptions {
  /** Force inline secret transport, e.g. when testing an unsaved config. */
  inlineSecrets?: boolean
}

const PROXY_VENDOR_BY_PATH: Record<string, string> = {
  '/ws/volc': 'volc',
  '/ws/mistral': 'mistral',
  '/ws/deepgram': 'deepgram',
  '/ws/assemblyai': 'assemblyai',
  '/ws/elevenlabs': 'elevenlabs',
  '/ws/gladia': 'gladia',
  '/ws/sixtydb': 'sixtydb',
}

export function resolveProxyVendor(proxyBaseUrl: string): string | null {
  try {
    const url = new URL(proxyBaseUrl)
    return PROXY_VENDOR_BY_PATH[url.pathname] ?? null
  } catch {
    return null
  }
}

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
  options?: ProxyConnectOptions,
): WebSocket {
  const query = new URLSearchParams(params)
  for (const key of ['apiKey', 'appKey', 'accessKey']) query.delete(key)
  const url = query.toString() ? `${proxyBaseUrl}?${query.toString()}` : proxyBaseUrl
  const vendor = resolveProxyVendor(proxyBaseUrl)
  const secretValues = Object.values(secrets).filter((value): value is string => typeof value === 'string' && value.length > 0)
  const secretsAreVaulted = secretValues.length > 0 && secretValues.every((value) => value === SAFE_STORAGE_PLACEHOLDER)
  const useVault = !options?.inlineSecrets && isSafeStorageActive() && vendor !== null && secretsAreVaulted
  const authProtocol = useVault
    ? `${PROXY_PROVIDER_PROTOCOL_PREFIX}${vendor}`
    : encodeProxyAuthProtocol(secrets)
  return new WebSocket(url, [PROXY_SUBPROTOCOL, authProtocol])
}
