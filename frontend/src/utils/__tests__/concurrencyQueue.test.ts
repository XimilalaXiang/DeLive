import { describe, expect, it } from 'vitest'
import { createConcurrencyQueue } from '../concurrencyQueue'

describe('createConcurrencyQueue', () => {
  it('runs tasks up to the limit and drains pending tasks', async () => {
    const queue = createConcurrencyQueue(2)
    const release: Array<() => void> = []
    const started: number[] = []
    const task = (id: number) => () => new Promise<void>((resolve) => {
      started.push(id)
      release.push(resolve)
    })

    queue.run(task(1))
    queue.run(task(2))
    queue.run(task(3))
    expect(queue.activeCount()).toBe(2)
    expect(queue.pendingCount()).toBe(1)

    release.shift()?.()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(started).toEqual([1, 2, 3])
    release.shift()?.()
    release.shift()?.()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(queue.activeCount()).toBe(0)
  })
})
