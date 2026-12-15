interface HeartbeatSocket {
  readyState: number
  ping(): void
  terminate(): void
  on(event: string, listener: (...args: any[]) => void): unknown
  removeListener(event: string, listener: (...args: any[]) => void): unknown
}

export interface WebSocketHeartbeatOptions {
  intervalMs?: number
  timeoutMs?: number
}

const WS_OPEN = 1

/**
 * Keeps an upstream provider WebSocket honest: ping at a fixed interval and
 * terminate the connection if no pong arrives before the timeout. The close
 * handler in each proxy core then propagates the failure to the renderer so it
 * can reconnect.
 */
export function attachWebSocketHeartbeat(
  socket: HeartbeatSocket,
  onTimeout: () => void,
  options: WebSocketHeartbeatOptions = {},
): () => void {
  const intervalMs = options.intervalMs ?? 30_000
  const timeoutMs = options.timeoutMs ?? 10_000
  let closed = false
  let pongTimer: ReturnType<typeof setTimeout> | null = null
  let interval: ReturnType<typeof setInterval> | null = null

  const clearPongTimer = () => {
    if (pongTimer !== null) {
      clearTimeout(pongTimer)
      pongTimer = null
    }
  }

  const cleanup = () => {
    if (closed) return
    closed = true
    clearPongTimer()
    if (interval !== null) clearInterval(interval)
    socket.removeListener('pong', handlePong)
    socket.removeListener('close', cleanup)
    socket.removeListener('error', cleanup)
  }

  const handlePong = () => {
    clearPongTimer()
  }

  interval = setInterval(() => {
    if (closed) return
    if (socket.readyState !== WS_OPEN) return
    try {
      socket.ping()
    } catch {
      cleanup()
      try { socket.terminate() } catch { /* ignore */ }
      onTimeout()
      return
    }
    clearPongTimer()
    pongTimer = setTimeout(() => {
      pongTimer = null
      if (closed) return
      cleanup()
      try { socket.terminate() } catch { /* ignore */ }
      onTimeout()
    }, timeoutMs)
  }, intervalMs)

  socket.on('pong', handlePong)
  socket.on('close', cleanup)
  socket.on('error', cleanup)

  return cleanup
}
