import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProxyWebSocketProvider } from '../proxyWebSocketProvider'
import type { ASRProviderInfo, ASRVendor, ProviderConfig } from '../../types/asr'

vi.mock('../../utils/proxyUrl', () => ({
  getProxyWsUrl: vi.fn(async (path: string) => `ws://localhost:23456${path}`),
}))

class FakeWebSocket {
  static instances: FakeWebSocket[] = []
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  onclose: ((event: { code: number; reason: string }) => void) | null = null
  sent: unknown[] = []

  constructor(readonly url: string, readonly protocols?: string | string[]) {
    FakeWebSocket.instances.push(this)
  }

  send(data: unknown): void {
    this.sent.push(data)
  }

  close(code = 1000, reason = 'disconnect'): void {
    this.onclose?.({ code, reason })
  }
}

class TestProxyProvider extends ProxyWebSocketProvider {
  readonly id = 'deepgram' as ASRVendor
  readonly info = {
    id: 'deepgram',
    name: 'Test Proxy',
    description: 'For testing',
    type: 'cloud',
    supportsStreaming: true,
    capabilities: {
      audioInputMode: 'pcm16',
      transport: { type: 'realtime' },
    },
    requiredConfigKeys: ['apiKey'],
    supportedLanguages: ['en'],
    website: 'https://test.com',
    configFields: [],
  } as ASRProviderInfo

  async connect(config: ProviderConfig): Promise<void> {
    await this.connectProxy({
      config,
      path: '/ws/deepgram',
      params: new URLSearchParams({ apiKey: 'sk-test', model: 'noval' }),
      secrets: { apiKey: 'sk-test' },
    })
  }
}

describe('ProxyWebSocketProvider', () => {
  afterEach(() => {
    FakeWebSocket.instances = []
    vi.unstubAllGlobals()
  })

  it('dispatches ready/partial/final/error messages and sends audio', async () => {
    vi.stubGlobal('WebSocket', FakeWebSocket as unknown as typeof WebSocket)
    const provider = new TestProxyProvider()
    const partial = vi.fn()
    const final = vi.fn()
    const finished = vi.fn()
    const error = vi.fn()
    provider.on('onPartial', partial)
    provider.on('onFinal', final)
    provider.on('onFinished', finished)
    provider.on('onError', error)

    const connecting = provider.connect({ apiKey: 'sk-test' })
    await new Promise((resolve) => setTimeout(resolve, 0))
    const socket = FakeWebSocket.instances[0]
    expect(socket).toBeDefined()
    socket.onmessage?.({ data: JSON.stringify({ type: 'partial', text: 'hello' }) })
    socket.onmessage?.({ data: JSON.stringify({ type: 'final', text: 'hello world' }) })
    socket.onmessage?.({ data: JSON.stringify({ type: 'error', message: 'boom' }) })
    socket.onmessage?.({ data: JSON.stringify({ type: 'ready' }) })
    await connecting

    expect(provider.state).toBe('connected')
    expect(partial).toHaveBeenCalledWith('hello')
    expect(final).toHaveBeenCalledWith('hello world')
    expect(finished).toHaveBeenCalledTimes(1)
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ code: 'SERVER_ERROR', message: 'boom' }))

    provider.sendAudio(new ArrayBuffer(4))
    expect(socket.sent).toContainEqual(expect.any(ArrayBuffer))

    await provider.disconnect()
    expect(socket.sent).toContainEqual(JSON.stringify({ type: 'audio_end' }))
    expect(provider.state).toBe('idle')
  })
})
