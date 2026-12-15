import { describe, expect, it } from 'vitest'
import {
  CURRENT_SESSION_SCHEMA_VERSION,
  normalizeTranscriptSession,
  upgradeTranscriptSessions,
} from './sessionSchema'
import { formatDate } from './storageUtils'

describe('sessionSchema', () => {
  it('normalizes ask history entries and citations', () => {
    const normalized = normalizeTranscriptSession({
      id: 'session-1',
      title: 'Session',
      date: '2026-03-10',
      time: '12:00',
      createdAt: 1,
      updatedAt: 2,
      transcript: 'Hello world',
      askHistory: [
        {
          id: 'turn-1',
          conversationId: 'conv-1',
          question: 'What happened?',
          answer: 'The team agreed to ship.',
          status: 'success',
          createdAt: 100,
          answeredAt: 200,
          citations: [
            { quote: 'We should ship it this week.', speakerLabel: 'Alice' },
          ],
        },
      ],
    })

    expect(normalized.askHistory).toEqual([
      {
        id: 'turn-1',
        conversationId: 'conv-1',
        question: 'What happened?',
        answer: 'The team agreed to ship.',
        status: 'success',
        createdAt: 100,
        answeredAt: 200,
        citations: [
          { quote: 'We should ship it this week.', speakerLabel: 'Alice' },
        ],
      },
    ])
  })

  it('normalizes mind map payloads', () => {
    const normalized = normalizeTranscriptSession({
      id: 'session-2',
      title: 'Mind Map Session',
      date: '2026-03-10',
      time: '12:10',
      createdAt: 1,
      updatedAt: 2,
      transcript: 'Hello world',
      mindMap: {
        markdown: '# Root\n## Branch',
        title: 'Root',
        status: 'success',
        generatedAt: 111,
        updatedAt: 222,
      },
    })

    expect(normalized.mindMap).toEqual({
      markdown: '# Root\n## Branch',
      title: 'Root',
      status: 'success',
      generatedAt: 111,
      updatedAt: 222,
    })
  })

  it('recomputes legacy UTC-derived dates from createdAt in local time', () => {
    const createdAt = 1765818000000
    const normalized = normalizeTranscriptSession({
      id: 'legacy-date',
      schemaVersion: 3,
      createdAt,
      updatedAt: createdAt,
      date: '1999-01-01',
      time: '00:00',
      transcript: 'hello',
    })

    expect(normalized.schemaVersion).toBe(CURRENT_SESSION_SCHEMA_VERSION)
    expect(normalized.date).toBe(formatDate(createdAt))
  })

  it('keeps the stored date for sessions already on the current schema', () => {
    const createdAt = 1765818000000
    const normalized = normalizeTranscriptSession({
      id: 'current-date',
      schemaVersion: CURRENT_SESSION_SCHEMA_VERSION,
      createdAt,
      updatedAt: createdAt,
      date: '2026-12-16',
      time: '01:00',
      transcript: 'hello',
    })

    expect(normalized.date).toBe('2026-12-16')
  })

  it('backfills missing duration from the last token timestamp', () => {
    const normalized = normalizeTranscriptSession({
      id: 'legacy-duration',
      schemaVersion: 3,
      createdAt: 1_000,
      updatedAt: 2_000,
      transcript: 'hello world',
      tokens: [
        { text: 'hello ', isFinal: true, startMs: 0, endMs: 1_200 },
        { text: 'world', isFinal: true, startMs: 1_200, endMs: 2_500 },
      ],
    })

    expect(normalized.duration).toBe(2_500)
  })

  it('normalizes revision history', () => {
    const normalized = normalizeTranscriptSession({
      id: 'session-revisions',
      title: 'Session',
      transcript: 'edited text',
      revisions: [{
        id: 'rev-1',
        createdAt: 123,
        label: 'segment-edit',
        transcript: 'original text',
        segments: [{ text: 'original text', isFinal: true }],
      }],
    })
    expect(normalized.revisions).toHaveLength(1)
    expect(normalized.revisions?.[0].label).toBe('segment-edit')
    expect(normalized.revisions?.[0].segments?.[0].text).toBe('original text')
  })

  it('skips normalization for sessions already on the current schema', () => {
    const current = normalizeTranscriptSession({
      id: 'current-session',
      schemaVersion: CURRENT_SESSION_SCHEMA_VERSION,
      createdAt: 1_000,
      updatedAt: 2_000,
      transcript: 'hello',
    })

    const upgraded = upgradeTranscriptSessions([current])
    expect(upgraded.changed).toBe(false)
    expect(upgraded.sessions[0]).toBe(current)
  })
})
