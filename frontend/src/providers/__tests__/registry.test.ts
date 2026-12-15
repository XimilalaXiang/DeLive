import { describe, expect, it } from 'vitest'
import { providerRegistry } from '../registry'
import { ASRVendor, isRealtimeTransport } from '../../types/asr'
import { ProxyWebSocketProvider } from '../proxyWebSocketProvider'

describe('provider registry contract', () => {
  it('registers 14 unique providers with transport metadata', () => {
    const providers = providerRegistry.getAllProviders()
    const ids = providers.map((provider) => provider.id)

    expect(providers).toHaveLength(14)
    expect(new Set(ids).size).toBe(14)
    for (const provider of providers) {
      expect(provider.name.trim().length).toBeGreaterThan(0)
      expect(provider.capabilities.transport.type).toBeTruthy()
      expect(['boolean', 'undefined']).toContain(typeof provider.supportsStreaming)
    }
  })

  it('builds a provider instance for every registered vendor', () => {
    for (const info of providerRegistry.getAllProviders()) {
      const instance = providerRegistry.create(info.id)
      expect(instance).toBeDefined()
      expect(instance?.id).toBe(info.id)
      expect(typeof instance?.connect).toBe('function')
      expect(typeof instance?.disconnect).toBe('function')
      expect(typeof instance?.sendAudio).toBe('function')
    }
  })

  it('keeps 8 realtime stream providers', () => {
    const realtime = providerRegistry.getAllProviders()
      .filter((provider) => isRealtimeTransport(provider.capabilities.transport))
    expect(realtime).toHaveLength(8)
  })

  it('uses the shared proxy socket base for realtime proxy providers', () => {
    const proxyVendors = [ASRVendor.AssemblyAI, ASRVendor.Deepgram, ASRVendor.ElevenLabs, ASRVendor.Gladia, ASRVendor.Mistral, ASRVendor.Sixtydb, ASRVendor.Volc]
    for (const vendor of proxyVendors) {
      expect(providerRegistry.create(vendor)).toBeInstanceOf(ProxyWebSocketProvider)
    }
  })
})
