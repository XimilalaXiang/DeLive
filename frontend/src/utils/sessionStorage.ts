import type { TranscriptSession } from '../types'
import {
  createTransaction,
  getMetaValue,
  META_KEY_SESSIONS_MIGRATED,
  openAppDatabase,
  removeLocalStorageItem,
  SESSION_STORE,
  SESSION_SUMMARY_STORE,
  SESSION_UPDATED_AT_INDEX,
  setMetaValue,
  STORAGE_KEYS,
  supportsIndexedDb,
  readJsonFromLocalStorage,
  writeJsonToLocalStorage,
} from './storageShared'

function getLegacySessionsFromLocalStorage(): TranscriptSession[] {
  return readJsonFromLocalStorage(STORAGE_KEYS.SESSIONS, [] as TranscriptSession[])
}

function saveLegacySessionsToLocalStorage(sessions: TranscriptSession[]): void {
  writeJsonToLocalStorage(
    STORAGE_KEYS.SESSIONS,
    sessions,
    'Failed to save sessions to localStorage:',
  )
}

function clearLegacySessionsFromLocalStorage(): void {
  removeLocalStorageItem(
    STORAGE_KEYS.SESSIONS,
    'Failed to clear sessions from localStorage:',
  )
}

function upsertLegacySessionInLocalStorage(session: TranscriptSession): void {
  const sessions = getLegacySessionsFromLocalStorage()
  const index = sessions.findIndex((item) => item.id === session.id)

  if (index === -1) {
    sessions.unshift(session)
  } else {
    sessions[index] = session
  }

  saveLegacySessionsToLocalStorage(sortSessions(sessions))
}

function deleteLegacySessionFromLocalStorage(id: string): void {
  saveLegacySessionsToLocalStorage(
    sortSessions(getLegacySessionsFromLocalStorage().filter((session) => session.id !== id)),
  )
}

function sortSessions(sessions: TranscriptSession[]): TranscriptSession[] {
  return [...sessions].sort((left, right) => {
    const leftTs = Math.max(left.createdAt || 0, left.updatedAt || 0)
    const rightTs = Math.max(right.createdAt || 0, right.updatedAt || 0)
    return rightTs - leftTs
  })
}

export function toSessionSummary(session: TranscriptSession): TranscriptSession {
  const summary: TranscriptSession = { ...session }
  delete summary.tokens
  delete summary.segments
  delete summary.askHistory
  delete summary.correction
  delete summary.revisions
  return summary
}

async function readSessionSummariesFromIndexedDb(): Promise<TranscriptSession[]> {
  const db = await openAppDatabase()
  return createTransaction<TranscriptSession[]>(db, SESSION_SUMMARY_STORE, 'readonly', (store, resolve, reject) => {
    const request = store.getAll()
    request.onerror = () => reject(request.error ?? new Error('Failed to read session summaries from IndexedDB'))
    request.onsuccess = () => resolve(sortSessions((request.result ?? []) as TranscriptSession[]))
  })
}

async function readSessionFromIndexedDb(id: string): Promise<TranscriptSession | null> {
  const db = await openAppDatabase()
  return createTransaction<TranscriptSession | null>(db, SESSION_STORE, 'readonly', (store, resolve, reject) => {
    const request = store.get(id)
    request.onerror = () => reject(request.error ?? new Error('Failed to read session from IndexedDB'))
    request.onsuccess = () => resolve((request.result as TranscriptSession | undefined) ?? null)
  })
}

async function replaceSessionSummariesInIndexedDb(summaries: TranscriptSession[]): Promise<void> {
  const db = await openAppDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(SESSION_SUMMARY_STORE, 'readwrite')
    const store = transaction.objectStore(SESSION_SUMMARY_STORE)
    const clearRequest = store.clear()
    clearRequest.onerror = () => reject(clearRequest.error ?? new Error('Failed to clear session summaries'))
    clearRequest.onsuccess = () => {
      for (const summary of summaries) store.put(summary)
    }
    transaction.onerror = () => reject(transaction.error ?? new Error('Failed to replace session summaries'))
    transaction.oncomplete = () => resolve()
  })
}

async function readSessionsFromIndexedDb(): Promise<TranscriptSession[]> {
  const db = await openAppDatabase()
  return createTransaction<TranscriptSession[]>(db, SESSION_STORE, 'readonly', (store, resolve, reject) => {
    const sessions: TranscriptSession[] = []
    const source = store.indexNames.contains(SESSION_UPDATED_AT_INDEX)
      ? store.index(SESSION_UPDATED_AT_INDEX)
      : store
    const request = source.openCursor(null, 'prev')

    request.onerror = () => reject(request.error ?? new Error('Failed to read sessions from IndexedDB'))
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) {
        resolve(source === store ? sortSessions(sessions) : sessions)
        return
      }

      sessions.push(cursor.value as TranscriptSession)
      cursor.continue()
    }
  })
}

async function replaceSessionsInIndexedDb(sessions: TranscriptSession[]): Promise<void> {
  const db = await openAppDatabase()
  const sortedSessions = sortSessions(sessions)
  const sortedSummaries = sortedSessions.map(toSessionSummary)

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction([SESSION_STORE, SESSION_SUMMARY_STORE], 'readwrite')
    const store = transaction.objectStore(SESSION_STORE)
    const summaryStore = transaction.objectStore(SESSION_SUMMARY_STORE)
    const clearRequest = store.clear()
    summaryStore.clear()

    clearRequest.onerror = () => reject(clearRequest.error ?? new Error('Failed to clear IndexedDB sessions'))
    clearRequest.onsuccess = () => {
      for (const session of sortedSessions) {
        store.put(session)
      }
      for (const summary of sortedSummaries) {
        summaryStore.put(summary)
      }
    }

    transaction.onerror = () => reject(transaction.error ?? new Error('Failed to replace IndexedDB sessions'))
    transaction.oncomplete = () => resolve()
  })
}

async function upsertSessionInIndexedDb(session: TranscriptSession): Promise<void> {
  const db = await openAppDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction([SESSION_STORE, SESSION_SUMMARY_STORE], 'readwrite')
    const store = transaction.objectStore(SESSION_STORE)
    const summaryStore = transaction.objectStore(SESSION_SUMMARY_STORE)
    store.put(session)
    summaryStore.put(toSessionSummary(session))
    transaction.onerror = () => reject(transaction.error ?? new Error('Failed to upsert session in IndexedDB'))
    transaction.oncomplete = () => resolve()
  })
}

async function upsertSessionsInIndexedDb(sessions: TranscriptSession[]): Promise<void> {
  if (sessions.length === 0) {
    return
  }

  const db = await openAppDatabase()
  const sortedSessions = sortSessions(sessions)

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction([SESSION_STORE, SESSION_SUMMARY_STORE], 'readwrite')
    const store = transaction.objectStore(SESSION_STORE)
    const summaryStore = transaction.objectStore(SESSION_SUMMARY_STORE)

    for (const session of sortedSessions) {
      store.put(session)
      summaryStore.put(toSessionSummary(session))
    }

    transaction.onerror = () => reject(transaction.error ?? new Error('Failed to upsert sessions in IndexedDB'))
    transaction.oncomplete = () => resolve()
  })
}

async function deleteSessionFromIndexedDb(id: string): Promise<void> {
  const db = await openAppDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction([SESSION_STORE, SESSION_SUMMARY_STORE], 'readwrite')
    transaction.objectStore(SESSION_STORE).delete(id)
    transaction.objectStore(SESSION_SUMMARY_STORE).delete(id)
    transaction.onerror = () => reject(transaction.error ?? new Error('Failed to delete session from IndexedDB'))
    transaction.oncomplete = () => resolve()
  })
}

async function ensureSessionMigration(): Promise<void> {
  if (!supportsIndexedDb()) {
    return
  }

  const migrated = await getMetaValue<boolean>(META_KEY_SESSIONS_MIGRATED)
  if (migrated) {
    return
  }

  const legacySessions = getLegacySessionsFromLocalStorage()
  if (legacySessions.length > 0) {
    await replaceSessionsInIndexedDb(legacySessions)
    clearLegacySessionsFromLocalStorage()
  }

  await setMetaValue(META_KEY_SESSIONS_MIGRATED, true)
}

export async function getSessions(): Promise<TranscriptSession[]> {
  if (!supportsIndexedDb()) {
    return getLegacySessionsFromLocalStorage()
  }

  try {
    await ensureSessionMigration()
    return await readSessionsFromIndexedDb()
  } catch (error) {
    console.error('Failed to load sessions from IndexedDB, falling back to localStorage:', error)
    return getLegacySessionsFromLocalStorage()
  }
}

export async function getSessionSummaries(): Promise<TranscriptSession[]> {
  if (!supportsIndexedDb()) {
    return getLegacySessionsFromLocalStorage()
  }

  try {
    await ensureSessionMigration()
    return await readSessionSummariesFromIndexedDb()
  } catch (error) {
    console.error('Failed to load session summaries from IndexedDB, falling back to full sessions:', error)
    return getSessions()
  }
}

export async function getSessionById(id: string): Promise<TranscriptSession | null> {
  if (!supportsIndexedDb()) {
    return getLegacySessionsFromLocalStorage().find((session) => session.id === id) ?? null
  }

  try {
    await ensureSessionMigration()
    return await readSessionFromIndexedDb(id)
  } catch (error) {
    console.error('Failed to load session detail from IndexedDB:', error)
    return null
  }
}

export async function saveSessionSummaries(sessions: TranscriptSession[]): Promise<void> {
  if (!supportsIndexedDb()) return
  try {
    await ensureSessionMigration()
    await replaceSessionSummariesInIndexedDb(sortSessions(sessions).map(toSessionSummary))
  } catch (error) {
    console.error('Failed to save session summaries to IndexedDB:', error)
  }
}

export async function patchSessionInStorage(
  id: string,
  updates: Partial<TranscriptSession>,
): Promise<TranscriptSession | null> {
  if (!supportsIndexedDb()) {
    const sessions = getLegacySessionsFromLocalStorage()
    const index = sessions.findIndex((session) => session.id === id)
    if (index === -1) return null
    const existing = sessions[index]
    const merged: TranscriptSession = {
      ...existing,
      ...updates,
      updatedAt: updates.updatedAt ?? Date.now(),
      lastPersistedAt: updates.lastPersistedAt ?? existing.lastPersistedAt ?? Date.now(),
    }
    sessions[index] = merged
    saveLegacySessionsToLocalStorage(sortSessions(sessions))
    return merged
  }

  try {
    await ensureSessionMigration()
    const db = await openAppDatabase()
    return await new Promise<TranscriptSession | null>((resolve, reject) => {
      const transaction = db.transaction([SESSION_STORE, SESSION_SUMMARY_STORE], 'readwrite')
      const store = transaction.objectStore(SESSION_STORE)
      const summaryStore = transaction.objectStore(SESSION_SUMMARY_STORE)
      const readRequest = store.get(id)
      readRequest.onerror = () => reject(readRequest.error ?? new Error('Failed to read session for patch'))
      readRequest.onsuccess = () => {
        const existing = readRequest.result as TranscriptSession | undefined
        if (!existing) {
          resolve(null)
          return
        }
        const now = Date.now()
        const merged: TranscriptSession = {
          ...existing,
          ...updates,
          updatedAt: updates.updatedAt ?? now,
          lastPersistedAt: updates.lastPersistedAt ?? existing.lastPersistedAt ?? now,
        }
        store.put(merged)
        summaryStore.put(toSessionSummary(merged))
        resolve(merged)
      }
      transaction.onerror = () => reject(transaction.error ?? new Error('Failed to patch session in IndexedDB'))
      transaction.onabort = () => reject(transaction.error ?? new Error('Session patch aborted'))
    })
  } catch (error) {
    console.error('Failed to patch session in IndexedDB:', error)
    return null
  }
}

export async function saveSessions(sessions: TranscriptSession[]): Promise<void> {
  const sortedSessions = sortSessions(sessions)

  if (!supportsIndexedDb()) {
    saveLegacySessionsToLocalStorage(sortedSessions)
    return
  }

  try {
    await ensureSessionMigration()
    await replaceSessionsInIndexedDb(sortedSessions)
  } catch (error) {
    console.error('Failed to save sessions to IndexedDB, falling back to localStorage:', error)
    saveLegacySessionsToLocalStorage(sortedSessions)
  }
}

export async function upsertSession(session: TranscriptSession): Promise<void> {
  if (!supportsIndexedDb()) {
    upsertLegacySessionInLocalStorage(session)
    return
  }

  try {
    await ensureSessionMigration()
    await upsertSessionInIndexedDb(session)
  } catch (error) {
    console.error('Failed to upsert session in IndexedDB, falling back to localStorage:', error)
    upsertLegacySessionInLocalStorage(session)
  }
}

export async function upsertSessions(sessions: TranscriptSession[]): Promise<void> {
  const sortedSessions = sortSessions(sessions)

  if (!supportsIndexedDb()) {
    for (const session of sortedSessions) {
      upsertLegacySessionInLocalStorage(session)
    }
    return
  }

  try {
    await ensureSessionMigration()
    await upsertSessionsInIndexedDb(sortedSessions)
  } catch (error) {
    console.error('Failed to upsert sessions in IndexedDB, falling back to localStorage:', error)
    for (const session of sortedSessions) {
      upsertLegacySessionInLocalStorage(session)
    }
  }
}

export async function deleteSessionById(id: string): Promise<void> {
  if (!supportsIndexedDb()) {
    deleteLegacySessionFromLocalStorage(id)
    return
  }

  try {
    await ensureSessionMigration()
    await deleteSessionFromIndexedDb(id)
  } catch (error) {
    console.error('Failed to delete session from IndexedDB, falling back to localStorage:', error)
    deleteLegacySessionFromLocalStorage(id)
  }
}

export async function addSession(session: TranscriptSession): Promise<void> {
  await upsertSession(session)
}

export async function updateSession(
  id: string,
  updates: Partial<TranscriptSession>,
): Promise<void> {
  const sessions = await getSessions()
  const index = sessions.findIndex((session) => session.id === id)
  if (index !== -1) {
    await upsertSession({ ...sessions[index], ...updates, updatedAt: Date.now() })
  }
}

export async function deleteSession(id: string): Promise<void> {
  await deleteSessionById(id)
}
