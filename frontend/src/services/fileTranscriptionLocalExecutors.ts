import { throwUserError, userErrorMessage } from '../utils/userErrors'
import type { FileTranscriptionConfig } from '../types/fileTranscription'
import type { TranscriptTokenData, TranscriptSegment, ProviderConfigData } from '../types'
import type { UpdateJob, TranscriptionResult } from './fileTranscriptionTypes'
import {
  transcribeFile as whisperCppTranscribeFile,
  whisperCppResponseToResult,
} from '../utils/whisperCppFileApi'
import { decodeFileToMonoWav } from '../utils/audioFileToWav'
import {
  transcribeFile as sixtydbTranscribeFile,
  sixtydbResponseToResult,
  SIXTYDB_MAX_FILE_BYTES,
} from '../utils/sixtydbFileApi'
import { createBundledRuntimeManager } from '../utils/localRuntimeManager'
import { fetchWithTimeout } from '../utils/fetchWithTimeout'
import { buildOpenAITranscriptionEndpoint } from '../utils/providerConfig'

export async function executeLocalOpenAI(
  file: File,
  config: FileTranscriptionConfig,
  baseUrl: string,
  model: string,
  apiKey: string | undefined,
  jobId: string,
  updateJob: UpdateJob,
  signal: AbortSignal,
): Promise<TranscriptionResult> {
  updateJob(jobId, { status: 'uploading', progress: 20 })

  const endpoint = buildOpenAITranscriptionEndpoint(baseUrl)

  updateJob(jobId, { status: 'transcribing', progress: 40 })

  const formData = new FormData()
  formData.append('file', file, file.name)
  formData.append('model', model)
  formData.append('response_format', 'verbose_json')

  const language = config.languageHints?.[0]
  if (language) {
    formData.append('language', language)
  }

  const headers: HeadersInit = {}
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`
  }

  const response = await fetchWithTimeout(endpoint, {
    method: 'POST',
    headers,
    body: formData,
    signal,
  })

  if (!response.ok) {
    const details = await response.text().catch(() => '')
    throw new Error(details || userErrorMessage('openAiCompatibleServiceError', undefined, response.status))
  }

  updateJob(jobId, { progress: 80 })

  const result = await response.json() as {
    text?: string
    duration?: number
    segments?: Array<{
      text: string
      start: number
      end: number
    }>
    words?: Array<{
      word: string
      start: number
      end: number
    }>
  }

  const transcript = (result.text ?? '').trim()

  if (!transcript) {
    throwUserError('openAiCompatibleEmptyTranscript')
  }

  let tokens: TranscriptTokenData[]
  let segments: TranscriptSegment[]

  if (result.words && result.words.length > 0) {
    tokens = result.words.map((w) => ({
      text: w.word,
      isFinal: true,
      startMs: Math.round(w.start * 1000),
      endMs: Math.round(w.end * 1000),
    }))
  } else {
    tokens = [{
      text: transcript,
      isFinal: true,
      startMs: 0,
      endMs: (result.duration ?? 0) * 1000,
    }]
  }

  if (result.segments && result.segments.length > 0) {
    segments = result.segments.map((seg) => ({
      text: seg.text.trim(),
      startMs: Math.round(seg.start * 1000),
      endMs: Math.round(seg.end * 1000),
      isFinal: true,
    }))
  } else {
    segments = [{
      text: transcript,
      startMs: 0,
      endMs: (result.duration ?? 0) * 1000,
      isFinal: true,
    }]
  }

  const durationMs = (result.duration ?? 0) * 1000

  return {
    transcript,
    tokens,
    segments,
    speakers: [],
    durationMs,
  }
}


export async function executeWhisperCpp(
  file: File,
  config: FileTranscriptionConfig,
  providerConfig: ProviderConfigData,
  jobId: string,
  updateJob: UpdateJob,
  signal: AbortSignal,
): Promise<TranscriptionResult> {
  updateJob(jobId, { status: 'uploading', progress: 10 })

  // Starts the bundled whisper-server, or reuses it if live capture already did.
  const snapshot = await createBundledRuntimeManager('whisper_cpp').start(providerConfig)
  if (signal.aborted) throw new Error('Transcription cancelled')

  updateJob(jobId, { progress: 25 })

  let decoded: { wav: Blob; durationMs: number }
  try {
    decoded = await decodeFileToMonoWav(file, 16000)
  } catch (err) {
    throwUserError('audioDecodeFailed', undefined, err instanceof Error ? err.message : String(err))
  }
  if (signal.aborted) throw new Error('Transcription cancelled')

  updateJob(jobId, { status: 'transcribing', progress: 40 })

  const response = await whisperCppTranscribeFile(
    snapshot.baseUrl,
    decoded.wav,
    { language: config.languageHints?.[0] },
    signal,
  )

  updateJob(jobId, { progress: 90 })

  const result = whisperCppResponseToResult(response, decoded.durationMs)
  if (!result.transcript) {
    throwUserError('whisperCppEmptyTranscript')
  }
  return result
}


export async function executeSixtydb(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: UpdateJob,
  signal: AbortSignal,
): Promise<TranscriptionResult> {
  if (file.size > SIXTYDB_MAX_FILE_BYTES) {
    throwUserError('sixtydbFileTooLarge', undefined, (file.size / (1024 * 1024)).toFixed(1))
  }

  updateJob(jobId, { status: 'uploading', progress: 20 })
  updateJob(jobId, { status: 'transcribing', progress: 40 })

  const response = await sixtydbTranscribeFile(
    apiKey,
    file,
    file.name,
    { languageHints: config.languageHints, diarize: config.enableSpeakerDiarization },
    signal,
  )

  updateJob(jobId, { progress: 90 })

  const result = sixtydbResponseToResult(response)
  if (!result.transcript) {
    console.warn('[60db] Empty transcription result. warning_codes:', response.warning_codes)
    throwUserError('sixtydbEmptyTranscript')
  }
  return result
}

