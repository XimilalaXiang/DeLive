import { describe, expect, it } from 'vitest'
import { MediaRecorderReconnectBuffer } from '../mediaRecorderReconnectBuffer'

describe('MediaRecorderReconnectBuffer', () => {
  it('replays the header before gap chunks and drops consumed chunks', () => {
    const buffer = new MediaRecorderReconnectBuffer()
    const header = new Blob(['header'])
    const first = new Blob(['first'])
    const gap = new Blob(['gap'])

    expect(buffer.observeHeader(header)).toBe(true)
    expect(buffer.observeHeader(first)).toBe(false)
    buffer.bufferWhileReconnecting(first)
    buffer.bufferWhileReconnecting(gap)

    expect(buffer.drainForReconnect()).toEqual([header, first, gap])
    expect(buffer.drainForReconnect()).toEqual([header])
  })

  it('bounds gap memory and can reset for a new recorder', () => {
    const buffer = new MediaRecorderReconnectBuffer(2)
    const header = new Blob(['header'])
    buffer.observeHeader(header)
    buffer.bufferWhileReconnecting(new Blob(['1']))
    buffer.bufferWhileReconnecting(new Blob(['2']))
    buffer.bufferWhileReconnecting(new Blob(['3']))

    expect(buffer.drainForReconnect()).toHaveLength(3)

    buffer.reset()
    expect(buffer.drainForReconnect()).toEqual([])
  })
})
