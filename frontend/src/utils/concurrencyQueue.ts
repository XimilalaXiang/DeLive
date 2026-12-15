export interface ConcurrencyQueue {
  run: (task: () => Promise<void>) => void
  activeCount: () => number
  pendingCount: () => number
}

/**
 * Run at most `limit` async tasks concurrently; additional tasks are queued
 * in FIFO order. Used to keep local/remote file transcription from exhausting
 * memory or provider quotas.
 */
export function createConcurrencyQueue(limit: number): ConcurrencyQueue {
  let active = 0
  const pending: Array<() => void> = []

  const start = (task: () => Promise<void>) => {
    active += 1
    void task().catch(() => undefined).finally(() => {
      active -= 1
      const next = pending.shift()
      if (next) next()
    })
  }

  return {
    run(task) {
      if (active < limit) {
        start(task)
      } else {
        pending.push(() => start(task))
      }
    },
    activeCount: () => active,
    pendingCount: () => pending.length,
  }
}
