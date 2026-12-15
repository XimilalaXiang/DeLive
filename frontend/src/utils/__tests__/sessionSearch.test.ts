import { describe, expect, it } from 'vitest'
import { buildSessionSearchText, filterSessionSearchEntries } from '../sessionSearch'
import type { Tag, TranscriptSession } from '../../types'

describe('buildSessionSearchText', () => {
  it('indexes title, transcript, summary, speakers and tag names', () => {
    const tags = [{ id: 't1', name: 'Important', color: 'blue' }] as Tag[]
    const session = {
      id: 's1',
      title: 'Weekly Sync',
      date: '2026-03-09',
      time: '10:00',
      transcript: 'Discussed launch',
      tagIds: ['t1'],
      postProcess: { summary: 'Launch plan', actionItems: ['Ship it'], chapters: [{ title: 'Intro', summary: 'Kickoff' }] },
      speakers: [{ id: 'sp1', label: 'Speaker 1', displayName: 'Alice' }],
      segments: [{ text: 'hi', speakerId: 'sp1' }],
    } as unknown as TranscriptSession

    const text = buildSessionSearchText(session, tags)
    expect(text).toContain('weekly sync')
    expect(text).toContain('discussed launch')
    expect(text).toContain('launch plan')
    expect(text).toContain('important')
    expect(text).toContain('alice')
    expect(text).toContain('intro')
  })

  it('filters entries by query', () => {
    expect(filterSessionSearchEntries([
      { id: 'a', text: 'weekly sync' },
      { id: 'b', text: 'launch plan' },
    ], 'LAUNCH')).toEqual(['b'])
  })
})
