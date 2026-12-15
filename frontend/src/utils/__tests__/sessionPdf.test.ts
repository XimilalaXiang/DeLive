import { describe, expect, it } from 'vitest'
import { buildSessionPdfHtml } from '../sessionPdf'
import type { TranscriptSession } from '../../types'

describe('buildSessionPdfHtml', () => {
  it('escapes user content and includes structured sections', () => {
    const session = {
      id: 's1', title: 'A <script> title', date: '2026-03-09', time: '10:00',
      transcript: 'hello & world', segments: [{ text: 'Hello', speakerId: 'sp1' }],
      speakers: [{ id: 'sp1', label: 'Speaker 1' }],
      translatedTranscript: { text: '你好', targetLanguage: 'zh' },
      postProcess: { summary: 'Summary', actionItems: ['Ship it'], keywords: ['sync'] },
    } as unknown as TranscriptSession
    const html = buildSessionPdfHtml(session)
    expect(html).toContain('A &lt;script&gt; title')
    expect(html).toContain('<strong>Speaker 1:</strong> Hello')
    expect(html).toContain('Summary')
    expect(html).toContain('Ship it')
  })
})
