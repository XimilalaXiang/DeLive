import { describe, expect, it, vi } from 'vitest'
import { createTranscriptEventBatcher } from '../transcriptEventBatcher'

describe('createTranscriptEventBatcher', () => {
  it('coalesces events into one scheduled apply and preserves order', () => {
    const applied: unknown[] = []
    const scheduled: Array<() => void> = []
    const batcher = createTranscriptEventBatcher(
      (events) => applied.push(...events),
      (flush) => scheduled.push(flush),
    )

    batcher.push({ type: 'tokens', tokens: [] })
    batcher.push({ type: 'partial-text', text: 'a' })
    expect(scheduled).toHaveLength(1)

    scheduled[0]()
    expect(applied).toEqual([
      { type: 'tokens', tokens: [] },
      { type: 'partial-text', text: 'a' },
    ])
  })

  it('flushes manually and clears pending work', () => {
    const apply = vi.fn()
    const batcher = createTranscriptEventBatcher(apply, () => {})

    batcher.push({ type: 'partial-text', text: 'a' })
    batcher.flush()
    expect(apply).toHaveBeenCalledTimes(1)
    expect(apply.mock.calls[0]?.[0]).toEqual([{ type: 'partial-text', text: 'a' }])

    batcher.push({ type: 'partial-text', text: 'b' })
    batcher.clear()
    batcher.flush()
    expect(apply).toHaveBeenCalledTimes(1)
  })
})
