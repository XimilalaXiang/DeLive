import { afterEach, describe, expect, it, vi } from 'vitest'
import { PROVIDER_CONNECT_TIMEOUT_MS, withConnectTimeout } from './providerSession'

afterEach(() => {
  vi.useRealTimers()
})

describe('withConnectTimeout', () => {
  it('rejects when connect never settles', async () => {
    vi.useFakeTimers()
    const promise = withConnectTimeout(new Promise(() => {}), '连接 Provider')
    const assertion = expect(promise).rejects.toThrow('连接 Provider超时')
    await vi.advanceTimersByTimeAsync(PROVIDER_CONNECT_TIMEOUT_MS)
    await assertion
  })

  it('resolves when connect succeeds', async () => {
    await expect(withConnectTimeout(Promise.resolve('ok'))).resolves.toBe('ok')
  })
})
