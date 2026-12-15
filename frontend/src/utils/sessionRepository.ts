import type { TranscriptSession } from '../types'
import {
  deleteSessionById,
  getSessionById,
  getSessionSummaries,
  getSessions,
  patchSessionInStorage,
  saveSessionSummaries,
  saveSessions,
  upsertSession,
  upsertSessions,
} from './sessionStorage'
import {
  CURRENT_SESSION_SCHEMA_VERSION,
  normalizeTranscriptSession,
  upgradeTranscriptSessions,
} from './sessionSchema'
import type { TranscriptPersistenceSnapshot } from './sessionSnapshot'
import { hasPostProcessContent } from './transcriptState'
import { reportStorageError } from './storageHealth'

export type SessionProgressSnapshot = TranscriptPersistenceSnapshot

export interface SessionLaunchState {
  sessions: TranscriptSession[]
  recoverableSession: TranscriptSession | null
}

let cachedSessions: TranscriptSession[] = []
let cacheReady = false
let summaryOnlyIds = new Set<string>()

function normalizeSession(session: TranscriptSession): TranscriptSession {
  return normalizeTranscriptSession(session)
}

function getCachedSessions(): TranscriptSession[] {
  return cachedSessions.slice()
}

function updateCachedSessions(sessions: TranscriptSession[]): TranscriptSession[] {
  cachedSessions = sessions
  cacheReady = true
  return cachedSessions
}

function persistSessions(sessions: TranscriptSession[]): TranscriptSession[] {
  const nextSessions = updateCachedSessions(sessions.map(normalizeSession))

  void saveSessions(nextSessions).catch((error) => {
    console.error('[sessionRepository] Failed to persist sessions:', error)
    reportStorageError('indexedDB', error)
  })

  return nextSessions
}

function persistSingleSession(sessionId: string, sessions: TranscriptSession[]): TranscriptSession[] {
  const nextSessions = updateCachedSessions(sessions)
  const targetSession = nextSessions.find((session) => session.id === sessionId)

  if (!targetSession) {
    return nextSessions
  }

  void upsertSession(targetSession).catch((error) => {
    console.error('[sessionRepository] Failed to persist session:', error)
    reportStorageError('indexedDB', error)
  })

  return nextSessions
}

function persistSessionBatch(sessionIds: string[], sessions: TranscriptSession[]): TranscriptSession[] {
  const nextSessions = updateCachedSessions(sessions)
  const targets = nextSessions.filter((session) => sessionIds.includes(session.id))

  if (targets.length === 0) {
    return nextSessions
  }

  void upsertSessions(targets).catch((error) => {
    console.error('[sessionRepository] Failed to persist session batch:', error)
    reportStorageError('indexedDB', error)
  })

  return nextSessions
}

function persistSessionDeletion(sessionId: string, sessions: TranscriptSession[]): TranscriptSession[] {
  const nextSessions = updateCachedSessions(sessions)

  void deleteSessionById(sessionId).catch((error) => {
    console.error('[sessionRepository] Failed to delete session:', error)
    reportStorageError('indexedDB', error)
  })

  return nextSessions
}

function updateSessionCollection(
  sessions: TranscriptSession[],
  sessionId: string,
  updates: Partial<TranscriptSession>
): TranscriptSession[] {
  const now = Date.now()

  return sessions.map((session) => {
    if (session.id !== sessionId) {
      return session
    }

    return {
      ...session,
      ...updates,
      updatedAt: now,
      lastPersistedAt: updates.lastPersistedAt ?? session.lastPersistedAt ?? now,
    }
  })
}

export const sessionRepository = {
  async loadForLaunch(): Promise<SessionLaunchState> {
    let summaries: TranscriptSession[] = []
    try {
      summaries = await getSessionSummaries()
    } catch (error) {
      console.warn('[sessionRepository] Failed to read session summaries:', error)
    }
    const canUseSummaries = summaries.length > 0
      && summaries.every((session) => session.schemaVersion === CURRENT_SESSION_SCHEMA_VERSION)

    let sessions: TranscriptSession[]
    let upgraded = { sessions: [] as TranscriptSession[], changed: false }
    if (canUseSummaries) {
      sessions = summaries
    } else {
      const loadedSessions = await getSessions()
      upgraded = upgradeTranscriptSessions(loadedSessions)
      sessions = upgraded.sessions
    }

    const interruptedSessionIds: string[] = []
    const now = Date.now()
    sessions = sessions.map((session) => {
      if (session.status !== 'recording') return session
      interruptedSessionIds.push(session.id)
      return {
        ...session,
        status: 'interrupted',
        wasInterrupted: true,
        updatedAt: now,
        lastPersistedAt: session.lastPersistedAt ?? now,
      }
    })

    if (!canUseSummaries) {
      const sessionIdsToPersist = upgraded.changed
        ? Array.from(new Set([
          ...sessions.map((session) => session.id),
          ...interruptedSessionIds,
        ]))
        : interruptedSessionIds
      if (sessionIdsToPersist.length > 0) {
        sessions = persistSessionBatch(sessionIdsToPersist, sessions)
      }
      await saveSessionSummaries(sessions)
    } else if (interruptedSessionIds.length > 0) {
      for (const sessionId of interruptedSessionIds) {
        const summary = sessions.find((session) => session.id === sessionId)
        void patchSessionInStorage(sessionId, {
          status: 'interrupted',
          wasInterrupted: true,
          updatedAt: now,
          lastPersistedAt: summary?.lastPersistedAt ?? now,
        }).catch((error) => reportStorageError('indexedDB', error))
      }
    }

    cachedSessions = sessions
    cacheReady = true
    summaryOnlyIds = new Set(canUseSummaries ? sessions.map((session) => session.id) : [])

    let recoverableSession = sessions.find((session) => {
      if (session.status !== 'interrupted') return false
      return Boolean(
        session.transcript
        || session.tokens?.length
        || session.translatedTranscript?.text
        || hasPostProcessContent(session.postProcess),
      )
    }) || null

    if (recoverableSession && canUseSummaries) {
      const fullSession = await getSessionById(recoverableSession.id)
      if (fullSession) {
        const normalized = normalizeSession(fullSession)
        sessions = sessions.map((session) => session.id === normalized.id ? normalized : session)
        cachedSessions = sessions
        summaryOnlyIds.delete(normalized.id)
        recoverableSession = normalized
      }
    }

    return { sessions, recoverableSession }
  },

  createDraft(session: TranscriptSession): TranscriptSession[] {
    const now = Date.now()
    const draftSession = normalizeSession({
      ...session,
      status: 'recording',
      lastPersistedAt: now,
      updatedAt: now,
    })

    const baseSessions = cacheReady ? getCachedSessions() : []
    const sessions = [draftSession, ...baseSessions]
    return persistSingleSession(draftSession.id, sessions)
  },

  updateMetadata(sessionId: string, updates: Partial<TranscriptSession>): TranscriptSession[] {
    const sessions = updateSessionCollection(getCachedSessions(), sessionId, updates)
    if (summaryOnlyIds.has(sessionId)) {
      updateCachedSessions(sessions)
      void patchSessionInStorage(sessionId, updates).catch((error) => reportStorageError('indexedDB', error))
      return sessions
    }
    return persistSingleSession(sessionId, sessions)
  },

  saveProgress(sessionId: string, snapshot: SessionProgressSnapshot): TranscriptSession[] {
    summaryOnlyIds.delete(sessionId)
    const now = Date.now()
    const existingSessions = getCachedSessions()
    const existingSession = existingSessions.find((session) => session.id === sessionId)
    const sessions = updateSessionCollection(existingSessions, sessionId, {
      transcript: snapshot.transcript,
      tokens: snapshot.tokens,
      providerId: snapshot.providerId,
      speakers: snapshot.speakers,
      segments: snapshot.segments,
      sourceMeta: snapshot.sourceMeta,
      translatedTranscript: snapshot.translatedTranscript,
      postProcess: snapshot.postProcess,
      status: 'recording',
      lastPersistedAt: now,
      ...(existingSession ? { duration: Math.max(0, now - existingSession.createdAt) } : {}),
    })

    return persistSingleSession(sessionId, sessions)
  },

  completeSession(sessionId: string, snapshot: SessionProgressSnapshot): TranscriptSession[] {
    summaryOnlyIds.delete(sessionId)
    const now = Date.now()
    const existingSessions = getCachedSessions()
    const existingSession = existingSessions.find((session) => session.id === sessionId)
    const sessions = updateSessionCollection(existingSessions, sessionId, {
      transcript: snapshot.transcript,
      tokens: snapshot.tokens,
      providerId: snapshot.providerId,
      speakers: snapshot.speakers,
      segments: snapshot.segments,
      sourceMeta: snapshot.sourceMeta,
      translatedTranscript: snapshot.translatedTranscript,
      postProcess: snapshot.postProcess,
      status: 'completed',
      lastPersistedAt: now,
      ...(existingSession ? { duration: Math.max(0, now - existingSession.createdAt) } : {}),
    })

    return persistSingleSession(sessionId, sessions)
  },

  acknowledgeInterrupted(sessionId: string): TranscriptSession[] {
    const sessions = updateSessionCollection(getCachedSessions(), sessionId, {
      status: 'completed',
    })
    if (summaryOnlyIds.has(sessionId)) {
      updateCachedSessions(sessions)
      void patchSessionInStorage(sessionId, { status: 'completed' }).catch((error) => reportStorageError('indexedDB', error))
      return sessions
    }
    return persistSingleSession(sessionId, sessions)
  },

  insertSession(session: TranscriptSession): TranscriptSession[] {
    const now = Date.now()
    const normalized = normalizeSession({
      ...session,
      status: session.status ?? 'completed',
      lastPersistedAt: now,
      updatedAt: now,
    })
    const baseSessions = cacheReady ? getCachedSessions() : []
    const sessions = [normalized, ...baseSessions.filter((item) => item.id !== normalized.id)]
    summaryOnlyIds.delete(normalized.id)
    return persistSingleSession(normalized.id, sessions)
  },

  async ensureSessionDetail(sessionId: string): Promise<TranscriptSession | null> {
    if (!summaryOnlyIds.has(sessionId)) {
      return getCachedSessions().find((session) => session.id === sessionId) ?? null
    }
    const fullSession = await getSessionById(sessionId)
    if (!fullSession) return null
    const normalized = normalizeSession(fullSession)
    updateCachedSessions(getCachedSessions().map((session) => (
      session.id === sessionId ? normalized : session
    )))
    summaryOnlyIds.delete(sessionId)
    return normalized
  },

  replaceAllSessions(sessions: TranscriptSession[]): TranscriptSession[] {
    return persistSessions(sessions)
  },

  deleteSession(sessionId: string): TranscriptSession[] {
    summaryOnlyIds.delete(sessionId)
    const sessions = getCachedSessions().filter((session) => session.id !== sessionId)
    return persistSessionDeletion(sessionId, sessions)
  },
}
