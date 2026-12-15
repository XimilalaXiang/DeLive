import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ASRVendor } from '../../types/asr/common'

const storage = new Map<string, string>()

beforeEach(() => {
  storage.clear()
  ;(globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => { storage.set(key, value) },
    removeItem: (key: string) => { storage.delete(key) },
  }
  vi.resetModules()
})

afterEach(() => {
  delete (globalThis as { localStorage?: unknown }).localStorage
})

describe('fileTranscriptionStore persistence', () => {
  it('marks persisted in-flight jobs as interrupted on reload', async () => {
    storage.set('desktoplive_file_transcription_jobs', JSON.stringify([
      { id: 'job-1', fileName: 'a.mp3', fileSize: 1, mimeType: 'audio/mpeg', status: 'transcribing', progress: 50, provider: 'groq', createdAt: 1 },
    ]))
    const { useFileTranscriptionStore } = await import('../fileTranscriptionStore')

    expect(useFileTranscriptionStore.getState().jobs[0]).toEqual(expect.objectContaining({
      id: 'job-1',
      status: 'error',
    }))
  })

  it('persists job updates to localStorage', async () => {
    const { useFileTranscriptionStore } = await import('../fileTranscriptionStore')
    const id = useFileTranscriptionStore.getState().addJob({
      fileName: 'a.mp3',
      fileSize: 1,
      mimeType: 'audio/mpeg',
      provider: ASRVendor.Groq,
    })
    useFileTranscriptionStore.getState().updateJob(id, { status: 'completed' })

    const saved = JSON.parse(storage.get('desktoplive_file_transcription_jobs') ?? '[]') as Array<{ id: string; status: string }>
    expect(saved.find((job) => job.id === id)?.status).toBe('completed')
  })
})
