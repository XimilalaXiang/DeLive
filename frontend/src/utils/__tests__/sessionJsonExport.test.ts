import { describe, expect, it } from 'vitest'
import { buildSessionJsonExport } from '../storageUtils'
import type { TranscriptSession } from '../../types'

describe('buildSessionJsonExport', () => {
  it('keeps structured session data and metadata', () => {
    const session = {
      id: 's1', title: 'Test', date: '2026-03-09', time: '10:00',
      transcript: 'hello', tokens: [{ text: 'hello', isFinal: true }],
      segments: [{ text: 'hello', speakerId: 'sp1' }],
    } as unknown as TranscriptSession
    const payload = JSON.parse(buildSessionJsonExport(session, '2026-12-16T00:00:00.000Z'))
    expect(payload.formatVersion).toBe(1)
    expect(payload.exportedAt).toBe('2026-12-16T00:00:00.000Z')
    expect(payload.session.segments[0].speakerId).toBe('sp1')
  })
})
