import { describe, expect, it } from 'vitest'
import { encodeProxyAuthProtocol, PROXY_AUTH_PROTOCOL_PREFIX } from '../proxyAuth'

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
})
