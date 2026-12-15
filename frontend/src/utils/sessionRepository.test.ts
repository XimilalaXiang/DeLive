import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TranscriptSession } from '../types'

const sessionStorageMock = vi.hoisted(() => ({
  getSessions: vi.fn<() => Promise<TranscriptSession[]>>(),
  getSessionSummaries: vi.fn<() => Promise<TranscriptSession[]>>(),
  getSessionById: vi.fn<(sessionId: string) => Promise<TranscriptSession | null>>(),
  saveSessions: vi.fn<(sessions: TranscriptSession[]) => Promise<void>>(),
  saveSessionSummaries: vi.fn<(sessions: TranscriptSession[]) => Promise<void>>(),
  upsertSession: vi.fn<(session: TranscriptSession) => Promise<void>>(),
  upsertSessions: vi.fn<(sessions: TranscriptSession[]) => Promise<void>>(),
  patchSessionInStorage: vi.fn<(sessionId: string, updates: Partial<TranscriptSession>) => Promise<TranscriptSession | null>>(),
  deleteSessionById: vi.fn<(sessionId: string) => Promise<void>>(),
}))

vi.mock('./sessionStorage', () => sessionStorageMock)

function makeSession(overrides: Partial<TranscriptSession> = {}): TranscriptSession {
  return {
    id: 'session-1',
    title: 'Test Session',
    date: '2026-03-09',
    time: '12:00',
    createdAt: 1,
    updatedAt: 1,
    transcript: '',
    ...overrides,
  }
}

describe('sessionRepository persistence strategy', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    sessionStorageMock.getSessions.mockResolvedValue([])
    sessionStorageMock.getSessionSummaries.mockResolvedValue([])
    sessionStorageMock.getSessionById.mockResolvedValue(null)
    sessionStorageMock.saveSessions.mockResolvedValue(undefined)
    sessionStorageMock.saveSessionSummaries.mockResolvedValue(undefined)
    sessionStorageMock.patchSessionInStorage.mockResolvedValue(null)
    sessionStorageMock.upsertSession.mockResolvedValue(undefined)
    sessionStorageMock.upsertSessions.mockResolvedValue(undefined)
    sessionStorageMock.deleteSessionById.mockResolvedValue(undefined)
  })

  it('persists draft creation via single-session upsert', async () => {
    const { sessionRepository } = await import('./sessionRepository')
    const draft = makeSession({ id: 'draft-1' })

    const sessions = sessionRepository.createDraft(draft)

    expect(sessions[0].id).toBe('draft-1')
    expect(sessionStorageMock.upsertSession).toHaveBeenCalledTimes(1)
    expect(sessionStorageMock.upsertSession).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'draft-1' }),
    )
    expect(sessionStorageMock.saveSessions).not.toHaveBeenCalled()
  })

  it('persists progress updates via single-session upsert', async () => {
    const { sessionRepository } = await import('./sessionRepository')
    const draft = makeSession({ id: 'draft-2' })

    sessionRepository.createDraft(draft)
    sessionStorageMock.upsertSession.mockClear()

    const sessions = sessionRepository.saveProgress('draft-2', {
      transcript: 'hello world',
    })

    expect(sessions[0].transcript).toBe('hello world')
    expect(sessionStorageMock.upsertSession).toHaveBeenCalledTimes(1)
    expect(sessionStorageMock.upsertSession).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'draft-2',
        transcript: 'hello world',
        status: 'recording',
      }),
    )
    expect(sessionStorageMock.saveSessions).not.toHaveBeenCalled()
  })

  it('records live session duration from createdAt on progress and completion', async () => {
    vi.useFakeTimers()
    try {
      const { sessionRepository } = await import('./sessionRepository')
      vi.setSystemTime(10_000)
      const draft = makeSession({ id: 'draft-duration', createdAt: 1_000, updatedAt: 1_000 })
      sessionRepository.createDraft(draft)

      const progress = sessionRepository.saveProgress('draft-duration', {
        transcript: 'hello',
      })
      expect(progress[0].duration).toBe(9_000)

      vi.setSystemTime(15_000)
      const completed = sessionRepository.completeSession('draft-duration', {
        transcript: 'hello world',
      })
      expect(completed[0].duration).toBe(14_000)
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps untouched session references on single-session metadata updates', async () => {
    const { sessionRepository } = await import('./sessionRepository')
    sessionRepository.createDraft(makeSession({ id: 'session-a' }))
    const sessions = sessionRepository.createDraft(makeSession({ id: 'session-b' }))
    const untouchedBefore = sessions.find((session) => session.id === 'session-a')

    const updated = sessionRepository.updateMetadata('session-b', { title: 'Updated B' })
    const untouchedAfter = updated.find((session) => session.id === 'session-a')

    expect(untouchedAfter).toBe(untouchedBefore)
  })

  it('marks interrupted sessions in batch on launch recovery', async () => {
    sessionStorageMock.getSessions.mockResolvedValue([
      makeSession({ id: 'recording-1', status: 'recording', transcript: 'alpha' }),
      makeSession({ id: 'completed-1', status: 'completed', transcript: 'beta' }),
      makeSession({ id: 'recording-2', status: 'recording', transcript: 'gamma' }),
    ])

    const { sessionRepository } = await import('./sessionRepository')
    const result = await sessionRepository.loadForLaunch()

    expect(result.sessions.filter((session) => session.status === 'interrupted')).toHaveLength(2)
    expect(sessionStorageMock.upsertSessions).toHaveBeenCalledTimes(1)
    const persistedSessions = sessionStorageMock.upsertSessions.mock.calls[0]?.[0] ?? []
    expect(persistedSessions).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'recording-1', status: 'interrupted' }),
      expect.objectContaining({ id: 'recording-2', status: 'interrupted' }),
    ]))
    expect(sessionStorageMock.saveSessions).not.toHaveBeenCalled()
  })

  it('persists upgraded sessions on launch even without interruption', async () => {
    sessionStorageMock.getSessions.mockResolvedValue([
      makeSession({ id: 'legacy-1', schemaVersion: 1, tagIds: undefined }),
    ])

    const { sessionRepository } = await import('./sessionRepository')
    const result = await sessionRepository.loadForLaunch()

    expect(result.sessions[0]).toEqual(expect.objectContaining({
      id: 'legacy-1',
      schemaVersion: 4,
      tagIds: [],
    }))
    expect(sessionStorageMock.upsertSessions).toHaveBeenCalledTimes(1)
    expect(sessionStorageMock.upsertSessions).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'legacy-1', schemaVersion: 4 }),
    ])
  })

  it('loads summaries at launch and hydrates details on demand', async () => {
    const summary = makeSession({ id: 'summary-1', schemaVersion: 4, transcript: 'hello' })
    sessionStorageMock.getSessionSummaries.mockResolvedValue([summary])
    sessionStorageMock.getSessionById.mockResolvedValue(makeSession({
      id: 'summary-1',
      transcript: 'hello',
      tokens: [{ text: 'hello', isFinal: true }],
    }))

    const { sessionRepository } = await import('./sessionRepository')
    const result = await sessionRepository.loadForLaunch()
    expect(sessionStorageMock.getSessions).not.toHaveBeenCalled()
    expect(result.sessions[0].id).toBe('summary-1')

    const detail = await sessionRepository.ensureSessionDetail('summary-1')
    expect(detail?.tokens).toHaveLength(1)
  })

  it('patches metadata on summary-only sessions instead of rewriting full records', async () => {
    sessionStorageMock.getSessionSummaries.mockResolvedValue([
      makeSession({ id: 'summary-2', schemaVersion: 4, transcript: 'hello' }),
    ])
    const { sessionRepository } = await import('./sessionRepository')
    await sessionRepository.loadForLaunch()
    sessionStorageMock.upsertSession.mockClear()

    sessionRepository.updateMetadata('summary-2', { title: 'Updated' })

    expect(sessionStorageMock.patchSessionInStorage).toHaveBeenCalledWith('summary-2', { title: 'Updated' })
    expect(sessionStorageMock.upsertSession).not.toHaveBeenCalled()
  })

  it('uses full replace only for replaceAllSessions', async () => {
    const { sessionRepository } = await import('./sessionRepository')
    const sessions = [
      makeSession({ id: 'session-a' }),
      makeSession({ id: 'session-b', createdAt: 2, updatedAt: 2 }),
    ]

    sessionRepository.replaceAllSessions(sessions)

    expect(sessionStorageMock.saveSessions).toHaveBeenCalledTimes(1)
    expect(sessionStorageMock.upsertSession).not.toHaveBeenCalled()
    expect(sessionStorageMock.upsertSessions).not.toHaveBeenCalled()
  })
})
