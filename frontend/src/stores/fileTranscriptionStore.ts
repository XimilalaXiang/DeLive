import { create } from 'zustand'
import type { FileTranscriptionJob, FileTranscriptionJobStatus } from '../types/fileTranscription'
import { generateId } from '../utils/storageUtils'

interface FileTranscriptionState {
  jobs: FileTranscriptionJob[]

  addJob: (job: Omit<FileTranscriptionJob, 'id' | 'createdAt' | 'status' | 'progress'>) => string
  updateJob: (id: string, updates: Partial<FileTranscriptionJob>) => void
  removeJob: (id: string) => void
  clearCompleted: () => void

  getJob: (id: string) => FileTranscriptionJob | undefined
  getActiveJobs: () => FileTranscriptionJob[]
  getCompletedJobs: () => FileTranscriptionJob[]
}

const ACTIVE_STATUSES: FileTranscriptionJobStatus[] = ['queued', 'uploading', 'transcribing']
export const FILE_TRANSCRIPTION_JOBS_STORAGE_KEY = 'desktoplive_file_transcription_jobs'

function loadPersistedJobs(): FileTranscriptionJob[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(FILE_TRANSCRIPTION_JOBS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((job): job is FileTranscriptionJob => (
        typeof job === 'object' && job !== null
        && typeof (job as FileTranscriptionJob).id === 'string'
        && typeof (job as FileTranscriptionJob).fileName === 'string'
      ))
      .map((job) => (
        ACTIVE_STATUSES.includes(job.status)
          ? { ...job, status: 'error' as const, error: job.error || '应用重启，任务已中断' }
          : job
      ))
  } catch {
    return []
  }
}

function persistJobs(jobs: FileTranscriptionJob[]): void {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(FILE_TRANSCRIPTION_JOBS_STORAGE_KEY, JSON.stringify(jobs))
  } catch (error) {
    console.error('[FileTranscriptionStore] Failed to persist jobs:', error)
  }
}

export const useFileTranscriptionStore = create<FileTranscriptionState>((set, get) => ({
  jobs: loadPersistedJobs(),

  addJob: (partial) => {
    const id = generateId()
    const job: FileTranscriptionJob = {
      ...partial,
      id,
      status: 'queued',
      progress: 0,
      createdAt: Date.now(),
    }
    set((s) => {
      const jobs = [job, ...s.jobs]
      persistJobs(jobs)
      return { jobs }
    })
    return id
  },

  updateJob: (id, updates) => {
    set((s) => {
      const jobs = s.jobs.map((j) => (j.id === id ? { ...j, ...updates } : j))
      persistJobs(jobs)
      return { jobs }
    })
  },

  removeJob: (id) => {
    set((s) => {
      const jobs = s.jobs.filter((j) => j.id !== id)
      persistJobs(jobs)
      return { jobs }
    })
  },

  clearCompleted: () => {
    set((s) => {
      const jobs = s.jobs.filter((j) => j.status !== 'completed')
      persistJobs(jobs)
      return { jobs }
    })
  },

  getJob: (id) => get().jobs.find((j) => j.id === id),

  getActiveJobs: () => get().jobs.filter((j) => ACTIVE_STATUSES.includes(j.status)),

  getCompletedJobs: () => get().jobs.filter((j) => j.status === 'completed'),
}))
