import { openAppDatabase, SESSION_AUDIO_STORE } from './storageShared'

interface StoredSessionAudio {
  id: string
  blob: Blob
  mimeType: string
  createdAt: number
}

function runRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
  })
}

export async function saveSessionAudio(sessionId: string, blob: Blob): Promise<void> {
  const db = await openAppDatabase()
  const transaction = db.transaction(SESSION_AUDIO_STORE, 'readwrite')
  const record: StoredSessionAudio = {
    id: sessionId,
    blob,
    mimeType: blob.type || 'audio/wav',
    createdAt: Date.now(),
  }
  transaction.objectStore(SESSION_AUDIO_STORE).put(record)
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Failed to save session audio'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Session audio save aborted'))
  })
}

export async function getSessionAudio(sessionId: string): Promise<Blob | null> {
  const db = await openAppDatabase()
  const transaction = db.transaction(SESSION_AUDIO_STORE, 'readonly')
  const record = await runRequest<StoredSessionAudio | undefined>(
    transaction.objectStore(SESSION_AUDIO_STORE).get(sessionId),
  )
  return record?.blob ?? null
}

export async function deleteSessionAudio(sessionId: string): Promise<void> {
  const db = await openAppDatabase()
  const transaction = db.transaction(SESSION_AUDIO_STORE, 'readwrite')
  transaction.objectStore(SESSION_AUDIO_STORE).delete(sessionId)
  await new Promise<void>((resolve) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => resolve()
  })
}
