import { describe, expect, it } from 'vitest'
import { buildCrossSessionContext } from '../sessionRag'
import type { TranscriptSession } from '../../types'

function session(id: string, title: string, transcript: string): TranscriptSession {
  return {
    id, title, date: '2026-03-09', time: '10:00', transcript,
    postProcess: { summary: '' },
  } as unknown as TranscriptSession
}

describe('buildCrossSessionContext', () => {
  it('includes only matching other sessions', () => {
    const sessions = [
      session('current', 'Current', 'unrelated'),
      session('other', 'Budget review', 'We approved the budget for Q3.'),
    ]
    const context = buildCrossSessionContext(sessions, 'current', 'budget')
    expect(context).toContain('Budget review')
    expect(context).toContain('budget for Q3')
    expect(context).not.toContain('unrelated')
  })

  it('returns empty when nothing matches', () => {
    const sessions = [session('current', 'Current', 'hello')]
    expect(buildCrossSessionContext(sessions, 'current', 'zzz')).toBe('')
  })
})
