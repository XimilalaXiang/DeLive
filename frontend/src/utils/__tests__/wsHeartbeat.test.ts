import { EventEmitter } from 'events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { attachWebSocketHeartbeat } from '../../../../shared/wsHeartbeat'

class FakeSocket extends EventEmitter {
  readyState = 1
  ping = vi.fn()
  terminate = vi.fn()
}

afterEach(() => {
  vi.useRealTimers()
})

describe('attachWebSocketHeartbeat', () => {
  it('terminates and reports a timeout when pong is missing', () => {
    vi.useFakeTimers()
    const socket = new FakeSocket()
    const onTimeout = vi.fn()
    attachWebSocketHeartbeat(socket as never, onTimeout, { intervalMs: 1000, timeoutMs: 500 })
    vi.advanceTimersByTime(1000)
    expect(socket.ping).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(500)
    expect(socket.terminate).toHaveBeenCalledOnce()
    expect(onTimeout).toHaveBeenCalledOnce()
  })

  it('continues when pong arrives before the timeout', () => {
    vi.useFakeTimers()
    const socket = new FakeSocket()
    const onTimeout = vi.fn()
    attachWebSocketHeartbeat(socket as never, onTimeout, { intervalMs: 1000, timeoutMs: 500 })
    vi.advanceTimersByTime(1000)
    socket.emit('pong')
    vi.advanceTimersByTime(500)
    expect(onTimeout).not.toHaveBeenCalled()
    expect(socket.terminate).not.toHaveBeenCalled()
  })
})
