import { describe, expect, it } from 'vitest'
import { buildSessionDocxBlob } from '../storageUtils'
import type { TranscriptSession } from '../../types'

describe('buildSessionDocxBlob', () => {
  it('builds a non-empty docx blob', async () => {
    const session = {
      id: 's1', title: 'Weekly Sync', date: '2026-03-09', time: '10:00',
      transcript: 'Hello world', segments: [{ text: 'Hello world', speakerId: 'sp1' }],
      speakers: [{ id: 'sp1', label: 'Speaker 1' }],
      postProcess: { summary: 'Short summary', actionItems: ['Ship it'], keywords: ['sync'] },
    } as unknown as TranscriptSession
    const blob = await buildSessionDocxBlob(session)
    expect(blob.size).toBeGreaterThan(100)
    expect(blob.type).toContain('application/vnd.openxmlformats')
  })
})
