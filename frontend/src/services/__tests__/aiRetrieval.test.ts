import { describe, expect, it } from 'vitest'
import { buildAskUserPrompt, selectRelevantTranscriptContext } from '../aiPrompts'
import type { TranscriptSession } from '../../types'

describe('selectRelevantTranscriptContext', () => {
  it('returns the whole text when under budget', () => {
    expect(selectRelevantTranscriptContext('short', 'anything', 100)).toBe('short')
  })

  it('selects the relevant chunk from a long transcript', () => {
    const transcript = `${'alpha beta gamma. '.repeat(400)}needle appears here. ${'omega delta. '.repeat(400)}`
    const selected = selectRelevantTranscriptContext(transcript, 'needle', 3000)
    expect(selected).toContain('needle appears here.')
    expect(selected.length).toBeLessThanOrEqual(3000)
  })

  it('includes related-session excerpts in the ask prompt when present', () => {
    const session = { title: 'Current', transcript: 'current transcript', date: '2026-01-01', time: '10:00' } as unknown as TranscriptSession
    const prompt = buildAskUserPrompt(session, 'what changed?', 'en', undefined, '## Other session\nbudget increased')
    expect(prompt).toContain('Related excerpts from other sessions')
    expect(prompt).toContain('budget increased')
  })

  it('falls back to a prefix when no term matches', () => {
    const transcript = 'alpha beta. '.repeat(400)
    const selected = selectRelevantTranscriptContext(transcript, 'zzz', 500)
    expect(selected).toContain('[truncated]')
    expect(selected.length).toBeLessThanOrEqual(520)
  })
})
