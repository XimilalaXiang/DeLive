import { describe, expect, it } from 'vitest'
import { connectProxyWebSocket, encodeProxyAuthProtocol, PROXY_AUTH_PROTOCOL_PREFIX, PROXY_PROVIDER_PROTOCOL_PREFIX } from '../proxyAuth'
import { setSafeStorageActive } from '../settingsSecretFields'

describe('proxy auth protocol', () => {
  it('encodes secrets into a valid websocket subprotocol token', () => {
    const token = encodeProxyAuthProtocol({ apiKey: 'sk-test', appKey: 'app' })
    expect(token.startsWith(PROXY_AUTH_PROTOCOL_PREFIX)).toBe(true)
    const payload = token.slice(PROXY_AUTH_PROTOCOL_PREFIX.length)
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    const decoded = JSON.parse(atob(padded))
    expect(decoded).toEqual({ apiKey: 'sk-test', appKey: 'app' })
  })

  it('strips secrets from the URL and sends them via subprotocols', () => {
    const instances: Array<{ url: string; protocols?: string | string[] }> = []
    class FakeWebSocket {
      constructor(url: string, protocols?: string | string[]) {
        instances.push({ url, protocols })
      }
    }
    const original = globalThis.WebSocket
    ;(globalThis as unknown as { WebSocket: typeof WebSocket }).WebSocket = FakeWebSocket as unknown as typeof WebSocket
    try {
      connectProxyWebSocket('ws://localhost:23456/ws/deepgram', new URLSearchParams({ apiKey: 'sk-secret', model: 'nova-3' }), { apiKey: 'sk-secret' })
    } finally {
      ;(globalThis as unknown as { WebSocket: typeof WebSocket }).WebSocket = original
    }
    expect(instances).toHaveLength(1)
    expect(instances[0].url).toBe('ws://localhost:23456/ws/deepgram?model=nova-3')
    expect(instances[0].url).not.toContain('sk-secret')
    expect(Array.isArray(instances[0].protocols)).toBe(true)
    expect((instances[0].protocols as string[])[0]).toBe('delive-v1')
    expect((instances[0].protocols as string[])[1].startsWith(PROXY_AUTH_PROTOCOL_PREFIX)).toBe(true)
  })

  it('uses the provider vault marker only when secrets are vault placeholders', () => {
    const instances: Array<{ url: string; protocols?: string | string[] }> = []
    class FakeWebSocket {
      constructor(url: string, protocols?: string | string[]) {
        instances.push({ url, protocols })
      }
    }
    const original = globalThis.WebSocket
    ;(globalThis as unknown as { WebSocket: typeof WebSocket }).WebSocket = FakeWebSocket as unknown as typeof WebSocket
    setSafeStorageActive(true)
    try {
      connectProxyWebSocket(
        'ws://localhost:23456/ws/deepgram',
        new URLSearchParams({ apiKey: '{{SAFE_STORAGE}}', model: 'nova-3' }),
        { apiKey: '{{SAFE_STORAGE}}' },
      )
    } finally {
      setSafeStorageActive(false)
      ;(globalThis as unknown as { WebSocket: typeof WebSocket }).WebSocket = original
    }
    expect(instances).toHaveLength(1)
    expect(instances[0].url).toBe('ws://localhost:23456/ws/deepgram?model=nova-3')
    expect(instances[0].url).not.toContain('sk-secret')
    expect(instances[0].protocols).toEqual([
      'delive-v1',
      PROXY_PROVIDER_PROTOCOL_PREFIX + 'deepgram',
    ])
    expect(JSON.stringify(instances[0])).not.toContain('sk-secret')
  })

  it('sends openai credentials inline when the config was entered this session', () => {
    const instances: Array<{ url: string; protocols?: string | string[] }> = []
    class FakeWebSocket {
      constructor(url: string, protocols?: string | string[]) {
        instances.push({ url, protocols })
      }
    }
    const original = globalThis.WebSocket
    ;(globalThis as unknown as { WebSocket: typeof WebSocket }).WebSocket = FakeWebSocket as unknown as typeof WebSocket
    setSafeStorageActive(true)
    try {
      connectProxyWebSocket(
        'ws://localhost:23456/ws/deepgram',
        new URLSearchParams({ apiKey: 'sk-new', model: 'nova-3' }),
        { apiKey: 'sk-new' },
      )
    } finally {
      setSafeStorageActive(false)
      ;(globalThis as unknown as { WebSocket: typeof WebSocket }).WebSocket = original
    }
    expect(instances[0].protocols?.[1].startsWith('delive-auth.')).toBe(true)
  })
})
