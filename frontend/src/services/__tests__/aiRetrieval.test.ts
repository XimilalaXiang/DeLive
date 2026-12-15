import { describe, expect, it } from 'vitest'
import { selectRelevantTranscriptContext } from '../aiPrompts'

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

  it('falls back to a prefix when no term matches', () => {
    const transcript = 'alpha beta. '.repeat(400)
    const selected = selectRelevantTranscriptContext(transcript, 'zzz', 500)
    expect(selected).toContain('[truncated]')
    expect(selected.length).toBeLessThanOrEqual(520)
  })
})
