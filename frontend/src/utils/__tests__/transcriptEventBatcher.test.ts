import { describe, expect, it, vi } from 'vitest'
import { createTranscriptEventBatcher, mergeTranscriptEvents } from '../transcriptEventBatcher'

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

  it('merges adjacent token events while preserving other event boundaries', () => {
    const merged = mergeTranscriptEvents([
      { type: 'tokens', tokens: [{ text: 'a', isFinal: true }] },
      { type: 'tokens', tokens: [{ text: 'b', isFinal: true }] },
      { type: 'partial-text', text: 'c' },
      { type: 'tokens', tokens: [{ text: 'd', isFinal: true }] },
    ])
    expect(merged).toEqual([
      { type: 'tokens', tokens: [{ text: 'a', isFinal: true }, { text: 'b', isFinal: true }] },
      { type: 'partial-text', text: 'c' },
      { type: 'tokens', tokens: [{ text: 'd', isFinal: true }] },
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
