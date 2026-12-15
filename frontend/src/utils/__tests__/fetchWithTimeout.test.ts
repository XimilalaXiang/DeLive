import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchWithTimeout } from '../fetchWithTimeout'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
  vi.restoreAllMocks()
})

describe('fetchWithTimeout', () => {
  it('adds a default abort signal', async () => {
    const mock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response('ok'))
    globalThis.fetch = mock as unknown as typeof fetch

    await fetchWithTimeout('http://example.test')

    const init = mock.mock.calls[0]?.[1]
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it('keeps the caller signal alongside the timeout signal', async () => {
    const mock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response('ok'))
    globalThis.fetch = mock as unknown as typeof fetch
    const controller = new AbortController()

    await fetchWithTimeout('http://example.test', { signal: controller.signal }, 5000)
    controller.abort()

    const init = mock.mock.calls[0]?.[1]
    expect(init?.signal?.aborted).toBe(true)
  })
})
