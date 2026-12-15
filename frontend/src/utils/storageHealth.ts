export const STORAGE_ERROR_EVENT = 'delive-storage-error'

export interface StorageErrorDetail {
  kind: string
  message: string
}

export function reportStorageError(kind: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error)
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(STORAGE_ERROR_EVENT, { detail: { kind, message } }))
  }
}

export async function getStorageEstimate(): Promise<{ usage: number; quota: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null
  try {
    const estimate = await navigator.storage.estimate()
    if (typeof estimate.usage !== 'number' || typeof estimate.quota !== 'number') return null
    return { usage: estimate.usage, quota: estimate.quota }
  } catch {
    return null
  }
}
