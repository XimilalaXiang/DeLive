import { describe, expect, it } from 'vitest'
import { buildSessionMarkdown } from '../storageUtils'
import type { TranscriptSession } from '../../types'

describe('buildSessionMarkdown', () => {
  it('includes speaker-aware transcript and translation', () => {
    const session = {
      id: 's1', title: 'Weekly Sync', date: '2026-03-09', time: '10:00',
      transcript: 'hello',
      segments: [{ text: 'Hello', speakerId: 'sp1' }],
      speakers: [{ id: 'sp1', label: 'Speaker 1' }],
      translatedTranscript: { text: '你好', targetLanguage: 'zh' },
    } as unknown as TranscriptSession
    const md = buildSessionMarkdown(session)
    expect(md).toContain('# Weekly Sync')
    expect(md).toContain('**Speaker 1**: Hello')
    expect(md).toContain('## Translation')
    expect(md).toContain('你好')
  })
})
