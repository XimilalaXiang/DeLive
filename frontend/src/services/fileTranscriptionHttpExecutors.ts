import { throwUserError, userErrorMessage } from '../utils/userErrors'
import type { FileTranscriptionConfig } from '../types/fileTranscription'
import type { TranscriptTokenData, TranscriptSegment, TranscriptSpeaker, ProviderConfigData } from '../types'
import type { UpdateJob, TranscriptionResult } from './fileTranscriptionTypes'
import {
  transcribeFile as mistralTranscribeFile,
  type MistralTranscriptionSegment,
} from '../utils/mistralFileApi'
import {
  transcribeFile as groqTranscribeFile,
  type GroqTranscriptionWord,
  type GroqTranscriptionSegment as GroqSegment,
} from '../utils/groqFileApi'
import { transcribeFile as siliconflowTranscribeFile } from '../utils/siliconflowFileApi'
import { transcribeFile as cloudflareTranscribeFile } from '../utils/cloudflareFileApi'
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

function mistralSegmentToStoredSegment(seg: MistralTranscriptionSegment): TranscriptSegment {
  return {
    text: seg.text.trim(),
    startMs: Math.round(seg.start * 1000),
    endMs: Math.round(seg.end * 1000),
    speakerId: seg.speaker_id,
    isFinal: true,
  }
}


function mistralSegmentsToTokens(segments: MistralTranscriptionSegment[]): TranscriptTokenData[] {
  return segments.map((seg) => ({
    text: seg.text,
    isFinal: true,
    startMs: Math.round(seg.start * 1000),
    endMs: Math.round(seg.end * 1000),
    speaker: seg.speaker_id,
  }))
}


function extractSpeakersFromMistral(segments: MistralTranscriptionSegment[]): TranscriptSpeaker[] {
  const ids = new Set<string>()
  for (const seg of segments) {
    if (seg.speaker_id) ids.add(seg.speaker_id)
  }
  return Array.from(ids).map((id) => ({ id, label: id }))
}


export async function executeMistral(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: UpdateJob,
  signal: AbortSignal,
): Promise<TranscriptionResult> {
  updateJob(jobId, { status: 'uploading', progress: 20 })

  updateJob(jobId, { status: 'transcribing', progress: 40 })
  const response = await mistralTranscribeFile(
    apiKey,
    file,
    {
      model: config.model || 'voxtral-mini-latest',
      language: config.languageHints?.[0],
      diarize: config.enableSpeakerDiarization,
      timestampGranularities: ['segment'],
    },
    signal,
  )

  updateJob(jobId, { progress: 90 })

  const hasSegments = response.segments && response.segments.length > 0

  let tokens: TranscriptTokenData[]
  let segments: TranscriptSegment[]
  let speakers: TranscriptSpeaker[]

  if (hasSegments) {
    tokens = mistralSegmentsToTokens(response.segments)
    segments = response.segments.map(mistralSegmentToStoredSegment)
    speakers = extractSpeakersFromMistral(response.segments)
  } else {
    tokens = [{
      text: response.text,
      isFinal: true,
      startMs: 0,
      endMs: (response.usage?.prompt_audio_seconds ?? 0) * 1000,
    }]
    segments = [{
      text: response.text.trim(),
      startMs: 0,
      endMs: (response.usage?.prompt_audio_seconds ?? 0) * 1000,
      isFinal: true,
    }]
    speakers = []
  }

  const durationMs = (response.usage?.prompt_audio_seconds ?? 0) * 1000

  return {
    transcript: response.text,
    tokens,
    segments,
    speakers,
    durationMs,
  }
}


function groqWordsToTokens(words: GroqTranscriptionWord[]): TranscriptTokenData[] {
  return words.map((w) => ({
    text: w.word,
    isFinal: true,
    startMs: Math.round(w.start * 1000),
    endMs: Math.round(w.end * 1000),
  }))
}


function groqSegmentsToStoredSegments(segments: GroqSegment[]): TranscriptSegment[] {
  return segments.map((seg) => ({
    text: seg.text.trim(),
    startMs: Math.round(seg.start * 1000),
    endMs: Math.round(seg.end * 1000),
    isFinal: true,
  }))
}


export async function executeGroq(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: UpdateJob,
  signal: AbortSignal,
): Promise<TranscriptionResult> {
  updateJob(jobId, { status: 'uploading', progress: 20 })

  updateJob(jobId, { status: 'transcribing', progress: 40 })
  const response = await groqTranscribeFile(
    apiKey,
    file,
    {
      model: config.model || 'whisper-large-v3-turbo',
      language: config.languageHints?.[0],
      timestampGranularities: ['word', 'segment'],
    },
    signal,
  )

  updateJob(jobId, { progress: 90 })

  let tokens: TranscriptTokenData[]
  let segments: TranscriptSegment[]

  if (response.words && response.words.length > 0) {
    tokens = groqWordsToTokens(response.words)
  } else if (response.segments && response.segments.length > 0) {
    tokens = response.segments.map((seg) => ({
      text: seg.text,
      isFinal: true,
      startMs: Math.round(seg.start * 1000),
      endMs: Math.round(seg.end * 1000),
    }))
  } else {
    tokens = [{
      text: response.text,
      isFinal: true,
      startMs: 0,
      endMs: (response.duration ?? 0) * 1000,
    }]
  }

  if (response.segments && response.segments.length > 0) {
    segments = groqSegmentsToStoredSegments(response.segments)
  } else {
    segments = [{
      text: response.text.trim(),
      startMs: 0,
      endMs: (response.duration ?? 0) * 1000,
      isFinal: true,
    }]
  }

  const durationMs = (response.duration ?? 0) * 1000

  return {
    transcript: response.text,
    tokens,
    segments,
    speakers: [],
    durationMs,
  }
}


export async function executeSiliconFlow(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: UpdateJob,
  signal: AbortSignal,
): Promise<TranscriptionResult> {
  updateJob(jobId, { status: 'uploading', progress: 20 })

  updateJob(jobId, { status: 'transcribing', progress: 40 })
  const response = await siliconflowTranscribeFile(
    apiKey,
    file,
    {
      model: config.model || 'FunAudioLLM/SenseVoiceSmall',
      language: config.languageHints?.[0],
    },
    signal,
  )

  updateJob(jobId, { progress: 90 })

  const tokens: TranscriptTokenData[] = [{
    text: response.text,
    isFinal: true,
    startMs: 0,
    endMs: 0,
  }]

  const segments: TranscriptSegment[] = [{
    text: response.text.trim(),
    startMs: 0,
    endMs: 0,
    isFinal: true,
  }]

  return {
    transcript: response.text,
    tokens,
    segments,
    speakers: [],
    durationMs: 0,
  }
}


export async function executeCloudflare(
  file: File,
  config: FileTranscriptionConfig,
  apiToken: string,
  accountId: string,
  jobId: string,
  updateJob: UpdateJob,
  signal: AbortSignal,
): Promise<TranscriptionResult> {
  updateJob(jobId, { status: 'uploading', progress: 20 })

  updateJob(jobId, { status: 'transcribing', progress: 40 })
  const response = await cloudflareTranscribeFile(
    apiToken,
    accountId,
    file,
    {
      model: config.model,
      language: config.languageHints?.[0],
    },
    signal,
  )

  updateJob(jobId, { progress: 90 })

  let tokens: TranscriptTokenData[]
  let segments: TranscriptSegment[]

  if (response.words.length > 0) {
    tokens = response.words.map((w) => ({
      text: w.word,
      isFinal: true,
      startMs: Math.round(w.start * 1000),
      endMs: Math.round(w.end * 1000),
    }))
  } else {
    tokens = [{
      text: response.text,
      isFinal: true,
      startMs: 0,
      endMs: (response.duration ?? 0) * 1000,
    }]
  }

  if (response.segments.length > 0) {
    segments = response.segments.map((seg) => ({
      text: seg.text.trim(),
      startMs: Math.round(seg.start * 1000),
      endMs: Math.round(seg.end * 1000),
      isFinal: true,
    }))
  } else {
    segments = [{
      text: response.text.trim(),
      startMs: 0,
      endMs: (response.duration ?? 0) * 1000,
      isFinal: true,
    }]
  }

  const durationMs = (response.duration ?? 0) * 1000

  return {
    transcript: response.text,
    tokens,
    segments,
    speakers: [],
    durationMs,
  }
}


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

