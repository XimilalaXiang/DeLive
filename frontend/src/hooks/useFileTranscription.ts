import { useCallback, useRef } from 'react'
import { useFileTranscriptionStore } from '../stores/fileTranscriptionStore'
import { createConcurrencyQueue } from '../utils/concurrencyQueue'
import { useSettingsStore } from '../stores/settingsStore'
import { useSessionStore } from '../stores/sessionStore'
import { sessionRepository } from '../utils/sessionRepository'
import { createDraftSession } from '../utils/sessionLifecycle'
import { useUIStore } from '../stores/uiStore'
import { throwUserError, userErrorMessage } from '../utils/userErrors'
import type { FileTranscriptionConfig } from '../types/fileTranscription'
import { waitForCompletion as sonioxWaitForCompletion, deleteTranscription as sonioxDeleteTranscription, deleteFile as sonioxDeleteFile } from '../utils/sonioxAsyncApi'
import { waitForCompletion as gladiaWaitForCompletion } from '../utils/gladiaFileApi'
import { waitForCompletion as assemblyaiWaitForCompletion } from '../utils/assemblyaiFileApi'
import { getFileTranscriptionConfigError } from '../utils/fileTranscriptionRouting'
import { buildProviderConnectConfig } from '../utils/providerConfig'
import type { ProviderConfigData } from '../types'
import { executeFileTranscription } from '../services/fileTranscriptionExecutors'
import type { TranscriptionResult } from '../services/fileTranscriptionTypes'
import {
  buildSegmentsFromTokens,
  extractSpeakers,
  gladiaExtractSpeakers,
  gladiaUtterancesToSegments,
  gladiaUtterancesToTokens,
  sonioxTokenToStoredToken,
} from '../services/fileTranscriptionAsyncExecutors'
import {
  assemblyaiExtractSpeakers,
  assemblyaiUtterancesToSegments,
  assemblyaiWordsToTokens,
} from '../services/fileTranscriptionStreamExecutors'

/* ─── Main hook ─────────────────────────────────────────────── */

const MAX_CONCURRENT_FILE_TRANSCRIPTIONS = 2
const fileTranscriptionQueue = createConcurrencyQueue(MAX_CONCURRENT_FILE_TRANSCRIPTIONS)

export function useFileTranscription() {
  const abortControllers = useRef<Map<string, AbortController>>(new Map())
  const { addJob, updateJob } = useFileTranscriptionStore()
  const jobs = useFileTranscriptionStore((s) => s.jobs)

  const submitFile = useCallback(async (file: File, config: FileTranscriptionConfig) => {
    const providerId = config.provider
    const settingsState = useSettingsStore.getState()
    const providerInfo = settingsState.availableProviders.find((p) => p.id === providerId)
    const providerConfig: ProviderConfigData = buildProviderConnectConfig(
      providerInfo,
      settingsState.getProviderConfig(providerId),
      settingsState.settings,
    )
    const apiKey = providerConfig.apiKey as string | undefined

    const jobId = addJob({
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || 'audio/mpeg',
      provider: config.provider,
    })

    // Report config problems on the job itself so they show in the list,
    // instead of rejecting before a job exists (which the page only logged).
    const configError = getFileTranscriptionConfigError(providerId, providerConfig, {
      isElectron: Boolean(window.electronAPI?.isElectron),
    })
    if (configError) {
      updateJob(jobId, {
        status: 'error',
        error: userErrorMessage(configError.key, undefined, ...configError.args),
      })
      return jobId
    }

    const controller = new AbortController()
    abortControllers.current.set(jobId, controller)

    fileTranscriptionQueue.run(async () => {
      try {
        if (controller.signal.aborted) throw new Error('Transcription cancelled')
        const result = await executeFileTranscription(
          providerId,
          file,
          config,
          providerConfig,
          apiKey,
          jobId,
          updateJob,
          controller.signal,
        )

        const now = Date.now()
        const session = createDraftSession({
          now,
          title: file.name.replace(/\.[^.]+$/, ''),
          providerId,
          sourceMeta: {
            captureMode: 'file',
            providerMode: 'unknown',
            platform: (window.electronAPI?.platform as 'win32' | 'darwin' | 'linux') || 'unknown',
          },
        })

        const completedSession = {
          ...session,
          transcript: result.transcript,
          tokens: result.tokens,
          segments: result.segments,
          speakers: result.speakers,
          duration: result.durationMs,
          status: 'completed' as const,
          updatedAt: now,
        }

        const sessions = sessionRepository.insertSession(completedSession)
        useSessionStore.setState({ sessions })

        updateJob(jobId, {
          status: 'completed',
          progress: 100,
          sessionId: session.id,
          completedAt: Date.now(),
          audioDurationMs: result.durationMs,
        })
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        if (message !== 'Transcription cancelled' && !controller.signal.aborted) {
          updateJob(jobId, { status: 'error', error: message })
        }
      } finally {
        abortControllers.current.delete(jobId)
      }
    })

    return jobId
  }, [addJob, updateJob])


  const resumeJob = useCallback(async (jobId: string) => {
    const job = useFileTranscriptionStore.getState().getJob(jobId)
    if (!job) return
    const provider = job.provider
    if (provider !== 'soniox' && provider !== 'gladia' && provider !== 'assemblyai') return
    const transcriptionId = provider === 'soniox'
      ? job.sonioxTranscriptionId
      : provider === 'gladia'
        ? job.gladiaTranscriptionId
        : job.assemblyaiTranscriptionId
    if (!transcriptionId) return

    const settingsState = useSettingsStore.getState()
    const providerInfo = settingsState.availableProviders.find((p) => p.id === provider)
    const providerConfig: ProviderConfigData = buildProviderConnectConfig(
      providerInfo,
      settingsState.getProviderConfig(provider),
      settingsState.settings,
    )
    const configError = getFileTranscriptionConfigError(provider, providerConfig, {
      isElectron: Boolean(window.electronAPI?.isElectron),
    })
    if (configError) {
      updateJob(jobId, {
        status: 'error',
        error: userErrorMessage(configError.key, undefined, ...configError.args),
      })
      return
    }

    const apiKey = providerConfig.apiKey as string
    const controller = new AbortController()
    abortControllers.current.set(jobId, controller)
    updateJob(jobId, { status: 'transcribing', progress: 50, error: undefined })

    fileTranscriptionQueue.run(async () => {
      let completed = false
      try {
        if (controller.signal.aborted) throw new Error('Transcription cancelled')
        const onProgress = (status: string, audioDurationMs?: number) => {
          const progressMap: Record<string, number> = { queued: 50, processing: 70, completed: 100 }
          updateJob(jobId, { progress: progressMap[status] ?? 60, audioDurationMs })
        }

        let result: TranscriptionResult
        if (provider === 'soniox') {
          const remote = await sonioxWaitForCompletion(apiKey, transcriptionId, onProgress, controller.signal)
          const storedTokens = remote.tokens.map(sonioxTokenToStoredToken)
          result = {
            transcript: storedTokens.map((t) => t.text).join(''),
            tokens: storedTokens,
            segments: buildSegmentsFromTokens(storedTokens),
            speakers: extractSpeakers(storedTokens),
            durationMs: storedTokens.length > 0 ? (storedTokens[storedTokens.length - 1].endMs ?? 0) : 0,
          }
        } else if (provider === 'gladia') {
          const remote = await gladiaWaitForCompletion(apiKey, transcriptionId, onProgress, controller.signal)
          const utterances = remote.result?.transcription?.utterances ?? []
          const fullTranscript = remote.result?.transcription?.full_transcript ?? ''
          if (!fullTranscript && utterances.length === 0) {
            const debugInfo = remote.result
              ? `metadata: ${JSON.stringify(remote.result.metadata)}`
              : `result is ${remote.result === null ? 'null' : 'undefined'}`
            throwUserError('gladiaEmptyTranscript', undefined, debugInfo)
          }
          const storedTokens = gladiaUtterancesToTokens(utterances)
          result = {
            transcript: fullTranscript,
            tokens: storedTokens,
            segments: gladiaUtterancesToSegments(utterances),
            speakers: gladiaExtractSpeakers(utterances),
            durationMs: remote.result?.metadata?.audio_duration
              ? remote.result.metadata.audio_duration * 1000
              : (storedTokens.length > 0 ? (storedTokens[storedTokens.length - 1].endMs ?? 0) : 0),
          }
        } else {
          const remote = await assemblyaiWaitForCompletion(
            apiKey,
            transcriptionId,
            controller.signal,
            (status) => onProgress(status),
          )
          const words = remote.words ?? []
          const utterances = remote.utterances ?? []
          const durationMs = (remote.audio_duration ?? 0) * 1000
          if (!remote.text && words.length === 0) {
            throw new Error('AssemblyAI returned an empty transcription result')
          }
          result = {
            transcript: remote.text ?? '',
            tokens: words.length > 0
              ? assemblyaiWordsToTokens(words)
              : [{ text: remote.text ?? '', isFinal: true, startMs: 0, endMs: durationMs }],
            segments: utterances.length > 0
              ? assemblyaiUtterancesToSegments(utterances)
              : [{ text: (remote.text ?? '').trim(), startMs: 0, endMs: durationMs, isFinal: true }],
            speakers: assemblyaiExtractSpeakers(utterances),
            durationMs,
          }
        }

        const now = Date.now()
        const session = createDraftSession({
          now,
          title: job.fileName.replace(/\.[^.]+$/, ''),
          providerId: provider,
          sourceMeta: {
            captureMode: 'file',
            providerMode: 'unknown',
            platform: (window.electronAPI?.platform as 'win32' | 'darwin' | 'linux') || 'unknown',
          },
        })
        const completedSession = {
          ...session,
          transcript: result.transcript,
          tokens: result.tokens,
          segments: result.segments,
          speakers: result.speakers,
          duration: result.durationMs,
          status: 'completed' as const,
          updatedAt: now,
        }

        const sessions = sessionRepository.insertSession(completedSession)
        useSessionStore.setState({ sessions })

        updateJob(jobId, {
          status: 'completed',
          progress: 100,
          sessionId: session.id,
          completedAt: Date.now(),
          audioDurationMs: result.durationMs,
        })
        completed = true
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error'
        if (message !== 'Transcription cancelled' && !controller.signal.aborted) {
          updateJob(jobId, { status: 'error', error: message })
        }
      } finally {
        if (provider === 'soniox' && (completed || controller.signal.aborted)) {
          try {
            await sonioxDeleteTranscription(apiKey, transcriptionId)
            if (job.sonioxFileId) await sonioxDeleteFile(apiKey, job.sonioxFileId)
          } catch (cleanupError) {
            console.warn('[FileTranscription] Soniox resume cleanup failed:', cleanupError)
          }
        }
        abortControllers.current.delete(jobId)
      }
    })
  }, [updateJob])

  const cancelJob = useCallback((jobId: string) => {
    const controller = abortControllers.current.get(jobId)
    if (controller) {
      controller.abort()
      abortControllers.current.delete(jobId)
    }
    updateJob(jobId, { status: 'cancelled' })
  }, [updateJob])

  const openResult = useCallback((jobId: string) => {
    const job = useFileTranscriptionStore.getState().getJob(jobId)
    if (job?.sessionId) {
      useUIStore.getState().openReview(job.sessionId)
    }
  }, [])

  return { jobs, submitFile, cancelJob, resumeJob, openResult }
}
