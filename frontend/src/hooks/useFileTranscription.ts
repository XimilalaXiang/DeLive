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
import type { TranscriptTokenData, TranscriptSegment, TranscriptSpeaker } from '../types'
import {
  uploadFile as sonioxUploadFile,
  createTranscription as sonioxCreateTranscription,
  waitForCompletion as sonioxWaitForCompletion,
  deleteTranscription as sonioxDeleteTranscription,
  deleteFile as sonioxDeleteFile,
  type SonioxTranscriptToken,
} from '../utils/sonioxAsyncApi'
import {
  transcribeFile as mistralTranscribeFile,
  type MistralTranscriptionSegment,
} from '../utils/mistralFileApi'
import {
  transcribeFile as groqTranscribeFile,
  type GroqTranscriptionWord,
  type GroqTranscriptionSegment as GroqSegment,
} from '../utils/groqFileApi'
import {
  transcribeFile as siliconflowTranscribeFile,
} from '../utils/siliconflowFileApi'
import {
  transcribeFile as cloudflareTranscribeFile,
} from '../utils/cloudflareFileApi'
import {
  uploadFile as gladiaUploadFile,
  createTranscription as gladiaCreateTranscription,
  waitForCompletion as gladiaWaitForCompletion,
  type GladiaUtterance,
} from '../utils/gladiaFileApi'
import { resolveGladiaFileModel } from '../types/asr/vendors/gladia'
import {
  transcribeFile as elevenlabsTranscribeFile,
  type ElevenLabsWord,
} from '../utils/elevenlabsFileApi'
import {
  transcribeFile as deepgramTranscribeFile,
  type DeepgramFileWord,
  type DeepgramFileUtterance,
} from '../utils/deepgramFileApi'
import {
  uploadFile as assemblyaiUploadFile,
  createTranscription as assemblyaiCreateTranscription,
  waitForCompletion as assemblyaiWaitForCompletion,
  type AssemblyAIWord,
  type AssemblyAIUtterance,
} from '../utils/assemblyaiFileApi'
import {
  transcribeFile as volcTranscribeFile,
  type VolcWord,
  type VolcUtterance,
} from '../utils/volcFileApi'
import {
  LOCAL_OPENAI_DEFAULT_BASE_URL,
  LOCAL_OPENAI_DEFAULT_MODEL,
} from '../types/asr/vendors/localOpenAI'
import { resolveSenseVoiceModel } from '../types/asr/vendors/sensevoice'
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
import { getFileTranscriptionConfigError } from '../utils/fileTranscriptionRouting'
import { buildOpenAITranscriptionEndpoint, buildProviderConnectConfig } from '../utils/providerConfig'
import type { ProviderConfigData } from '../types'
import { fetchWithTimeout } from '../utils/fetchWithTimeout'

/* ─── Soniox result conversion ──────────────────────────────── */

function sonioxTokenToStoredToken(t: SonioxTranscriptToken): TranscriptTokenData {
  return {
    text: t.text,
    isFinal: true,
    startMs: t.start_ms,
    endMs: t.end_ms,
    confidence: t.confidence,
    speaker: t.speaker,
    language: t.language,
  }
}

function buildSegmentsFromTokens(tokens: TranscriptTokenData[]): TranscriptSegment[] {
  if (tokens.length === 0) return []
  const segments: TranscriptSegment[] = []
  let currentSegment: TranscriptSegment = {
    text: '',
    startMs: tokens[0].startMs,
    speakerId: tokens[0].speaker,
    language: tokens[0].language,
    isFinal: true,
  }

  for (const token of tokens) {
    const speakerChanged = token.speaker && token.speaker !== currentSegment.speakerId
    if (speakerChanged && currentSegment.text.trim()) {
      segments.push({ ...currentSegment, text: currentSegment.text.trim() })
      currentSegment = {
        text: '',
        startMs: token.startMs,
        speakerId: token.speaker,
        language: token.language,
        isFinal: true,
      }
    }
    currentSegment.text += token.text
    currentSegment.endMs = token.endMs
  }

  if (currentSegment.text.trim()) {
    segments.push({ ...currentSegment, text: currentSegment.text.trim() })
  }
  return segments
}

function extractSpeakers(tokens: TranscriptTokenData[]): TranscriptSpeaker[] {
  const ids = new Set<string>()
  for (const t of tokens) {
    if (t.speaker) ids.add(t.speaker)
  }
  return Array.from(ids).map((id) => ({ id, label: id }))
}

/* ─── Mistral result conversion ─────────────────────────────── */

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

/* ─── Groq result conversion ───────────────────────────────── */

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

/* ─── Provider execution pipelines ──────────────────────────── */

interface TranscriptionResult {
  transcript: string
  tokens: TranscriptTokenData[]
  segments: TranscriptSegment[]
  speakers: TranscriptSpeaker[]
  durationMs: number
}

async function executeSoniox(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: (id: string, u: Record<string, unknown>) => void,
  signal: AbortSignal,
): Promise<TranscriptionResult> {
  let sonioxFileId: string | undefined
  let sonioxTranscriptionId: string | undefined
  try {
    updateJob(jobId, { status: 'uploading', progress: 10 })
    const fileInfo = await sonioxUploadFile(apiKey, file)
    sonioxFileId = fileInfo.id
    updateJob(jobId, { sonioxFileId, status: 'uploading', progress: 30 })

    updateJob(jobId, { status: 'transcribing', progress: 40 })
    const transcription = await sonioxCreateTranscription(apiKey, {
      fileId: fileInfo.id,
      model: config.model || 'stt-async-v6',
      languageHints: config.languageHints,
      enableSpeakerDiarization: config.enableSpeakerDiarization,
      translation: config.translationEnabled && config.translationTargetLanguage
        ? { type: 'one_way', target_language: config.translationTargetLanguage }
        : undefined,
    })
    sonioxTranscriptionId = transcription.id
    updateJob(jobId, { sonioxTranscriptionId, progress: 50 })

    const result = await sonioxWaitForCompletion(
      apiKey,
      transcription.id,
      (status, audioDurationMs) => {
        const progressMap: Record<string, number> = { queued: 50, processing: 70, completed: 100 }
        updateJob(jobId, { progress: progressMap[status] ?? 60, audioDurationMs })
      },
      signal,
    )

    const storedTokens = result.tokens.map(sonioxTokenToStoredToken)
    const transcript = storedTokens.map((t) => t.text).join('')
    const segments = buildSegmentsFromTokens(storedTokens)
    const speakers = extractSpeakers(storedTokens)
    const durationMs = storedTokens.length > 0 ? (storedTokens[storedTokens.length - 1].endMs ?? 0) : 0

    return { transcript, tokens: storedTokens, segments, speakers, durationMs }
  } finally {
    // Also runs when the job is cancelled or fails so remote quota/files are not leaked.
    try {
      if (sonioxTranscriptionId) await sonioxDeleteTranscription(apiKey, sonioxTranscriptionId)
      if (sonioxFileId) await sonioxDeleteFile(apiKey, sonioxFileId)
    } catch (cleanupErr) {
      console.warn('[FileTranscription] Soniox cleanup failed:', cleanupErr)
    }
  }
}

async function executeMistral(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: (id: string, u: Record<string, unknown>) => void,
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

async function executeGroq(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: (id: string, u: Record<string, unknown>) => void,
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

/* ─── ElevenLabs result conversion ─────────────────────────── */

function elevenlabsWordsToTokens(words: ElevenLabsWord[]): TranscriptTokenData[] {
  return words
    .filter((w) => w.type === 'word')
    .map((w) => ({
      text: w.text,
      isFinal: true,
      startMs: w.start != null ? Math.round(w.start * 1000) : 0,
      endMs: w.end != null ? Math.round(w.end * 1000) : 0,
      speaker: w.speaker_id ?? undefined,
    }))
}

function elevenlabsWordsToSegments(words: ElevenLabsWord[]): TranscriptSegment[] {
  const segments: TranscriptSegment[] = []
  let current: TranscriptSegment | null = null

  for (const w of words) {
    if (w.type !== 'word') continue

    const speakerId = w.speaker_id ?? undefined
    const speakerChanged = current && speakerId !== current.speakerId

    if (!current || speakerChanged) {
      if (current && current.text.trim()) {
        segments.push({ ...current, text: current.text.trim() })
      }
      current = {
        text: '',
        startMs: w.start != null ? Math.round(w.start * 1000) : 0,
        speakerId,
        isFinal: true,
      }
    }

    current.text += w.text
    current.endMs = w.end != null ? Math.round(w.end * 1000) : undefined
  }

  if (current && current.text.trim()) {
    segments.push({ ...current, text: current.text.trim() })
  }

  return segments
}

function elevenlabsExtractSpeakers(words: ElevenLabsWord[]): TranscriptSpeaker[] {
  const ids = new Set<string>()
  for (const w of words) {
    if (w.speaker_id) ids.add(w.speaker_id)
  }
  return Array.from(ids).map((id) => ({ id, label: id }))
}

async function executeElevenLabs(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: (id: string, u: Record<string, unknown>) => void,
  signal: AbortSignal,
): Promise<TranscriptionResult> {
  updateJob(jobId, { status: 'uploading', progress: 20 })

  updateJob(jobId, { status: 'transcribing', progress: 40 })
  const response = await elevenlabsTranscribeFile(
    apiKey,
    file,
    {
      modelId: 'scribe_v2',
      languageCode: config.languageHints?.[0],
      diarize: config.enableSpeakerDiarization,
      timestampsGranularity: 'word',
    },
    signal,
  )

  updateJob(jobId, { progress: 90 })

  const tokens = elevenlabsWordsToTokens(response.words)
  const segments = elevenlabsWordsToSegments(response.words)
  const speakers = elevenlabsExtractSpeakers(response.words)
  const durationMs = (response.audio_duration_secs ?? 0) * 1000

  return {
    transcript: response.text,
    tokens,
    segments,
    speakers,
    durationMs,
  }
}

async function executeSiliconFlow(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: (id: string, u: Record<string, unknown>) => void,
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

/* ─── Gladia result conversion ─────────────────────────────── */

function gladiaUtterancesToTokens(utterances: GladiaUtterance[]): TranscriptTokenData[] {
  const tokens: TranscriptTokenData[] = []
  for (const u of utterances) {
    if (u.words && u.words.length > 0) {
      for (const w of u.words) {
        tokens.push({
          text: w.word,
          isFinal: true,
          startMs: Math.round(w.start * 1000),
          endMs: Math.round(w.end * 1000),
          confidence: w.confidence,
          speaker: u.speaker != null ? `speaker_${u.speaker}` : undefined,
          language: u.language,
        })
      }
    } else {
      tokens.push({
        text: u.text,
        isFinal: true,
        startMs: Math.round(u.start * 1000),
        endMs: Math.round(u.end * 1000),
        confidence: u.confidence,
        speaker: u.speaker != null ? `speaker_${u.speaker}` : undefined,
        language: u.language,
      })
    }
  }
  return tokens
}

function gladiaUtterancesToSegments(utterances: GladiaUtterance[]): TranscriptSegment[] {
  return utterances.map((u) => ({
    text: u.text.trim(),
    startMs: Math.round(u.start * 1000),
    endMs: Math.round(u.end * 1000),
    speakerId: u.speaker != null ? `speaker_${u.speaker}` : undefined,
    language: u.language,
    isFinal: true,
  }))
}

function gladiaExtractSpeakers(utterances: GladiaUtterance[]): TranscriptSpeaker[] {
  const ids = new Set<string>()
  for (const u of utterances) {
    if (u.speaker != null) ids.add(`speaker_${u.speaker}`)
  }
  return Array.from(ids).map((id) => ({ id, label: id }))
}

async function executeGladia(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: (id: string, u: Record<string, unknown>) => void,
  signal: AbortSignal,
  fileModel?: string,
): Promise<TranscriptionResult> {
  updateJob(jobId, { status: 'uploading', progress: 10 })
  const uploadResult = await gladiaUploadFile(apiKey, file, signal)
  updateJob(jobId, { progress: 30 })

  updateJob(jobId, { status: 'transcribing', progress: 40 })
  const job = await gladiaCreateTranscription(
    apiKey,
    uploadResult.audio_url,
    {
      model: fileModel,
      languages: config.languageHints,
      diarization: config.enableSpeakerDiarization,
    },
    signal,
  )
  updateJob(jobId, { gladiaTranscriptionId: job.id, progress: 50 })

  const result = await gladiaWaitForCompletion(
    apiKey,
    job.id,
    (status, audioDurationMs) => {
      const progressMap: Record<string, number> = { queued: 50, processing: 70, completed: 100 }
      updateJob(jobId, { progress: progressMap[status] ?? 60, audioDurationMs })
    },
    signal,
  )

  console.debug('[FileTranscription] Gladia raw result:', JSON.stringify(result, null, 2))

  const utterances = result.result?.transcription?.utterances ?? []
  const fullTranscript = result.result?.transcription?.full_transcript ?? ''

  if (!fullTranscript && utterances.length === 0) {
    const debugInfo = result.result
      ? `metadata: ${JSON.stringify(result.result.metadata)}`
      : `result is ${result.result === null ? 'null' : 'undefined'}`
    throwUserError('gladiaEmptyTranscript', undefined, debugInfo)
  }

  const tokens = gladiaUtterancesToTokens(utterances)
  const segments = gladiaUtterancesToSegments(utterances)
  const speakers = gladiaExtractSpeakers(utterances)
  const durationMs = result.result?.metadata?.audio_duration
    ? result.result.metadata.audio_duration * 1000
    : (tokens.length > 0 ? (tokens[tokens.length - 1].endMs ?? 0) : 0)

  return {
    transcript: fullTranscript,
    tokens,
    segments,
    speakers,
    durationMs,
  }
}

async function executeCloudflare(
  file: File,
  config: FileTranscriptionConfig,
  apiToken: string,
  accountId: string,
  jobId: string,
  updateJob: (id: string, u: Record<string, unknown>) => void,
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

/* ─── Local OpenAI-compatible file transcription ───────────── */

async function executeLocalOpenAI(
  file: File,
  config: FileTranscriptionConfig,
  baseUrl: string,
  model: string,
  apiKey: string | undefined,
  jobId: string,
  updateJob: (id: string, u: Record<string, unknown>) => void,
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

/* ─── Deepgram result conversion ───────────────────────────── */

function deepgramWordsToTokens(words: DeepgramFileWord[]): TranscriptTokenData[] {
  return words.map((w) => ({
    text: w.punctuated_word || w.word,
    isFinal: true,
    startMs: Math.round(w.start * 1000),
    endMs: Math.round(w.end * 1000),
    confidence: w.confidence,
    speaker: w.speaker != null ? String(w.speaker) : undefined,
  }))
}

function deepgramUtterancesToSegments(utterances: DeepgramFileUtterance[]): TranscriptSegment[] {
  return utterances.map((u) => ({
    text: u.transcript.trim(),
    startMs: Math.round(u.start * 1000),
    endMs: Math.round(u.end * 1000),
    isFinal: true,
    speakerId: u.speaker != null ? String(u.speaker) : undefined,
  }))
}

function deepgramExtractSpeakers(utterances: DeepgramFileUtterance[]): TranscriptSpeaker[] {
  const ids = new Set<number>()
  for (const u of utterances) {
    if (u.speaker != null) ids.add(u.speaker)
  }
  return Array.from(ids)
    .sort((a, b) => a - b)
    .map((id) => ({ id: String(id), label: `Speaker ${id}` }))
}

/* ─── AssemblyAI result conversion ──────────────────────────── */

function assemblyaiWordsToTokens(words: AssemblyAIWord[]): TranscriptTokenData[] {
  return words.map((w) => ({
    text: w.text,
    isFinal: true as const,
    startMs: w.start,
    endMs: w.end,
    confidence: w.confidence,
    speaker: w.speaker ?? undefined,
  }))
}

function assemblyaiUtterancesToSegments(utterances: AssemblyAIUtterance[]): TranscriptSegment[] {
  return utterances.map((u) => ({
    text: u.text,
    startMs: u.start,
    endMs: u.end,
    isFinal: true as const,
    speakerId: u.speaker,
  }))
}

function assemblyaiExtractSpeakers(utterances: AssemblyAIUtterance[]): TranscriptSpeaker[] {
  const speakerSet = new Set<string>()
  for (const u of utterances) {
    if (u.speaker) speakerSet.add(u.speaker)
  }
  return Array.from(speakerSet)
    .sort()
    .map((id) => ({ id, label: `Speaker ${id}` }))
}

async function executeAssemblyAI(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: (id: string, u: Record<string, unknown>) => void,
  signal: AbortSignal,
): Promise<TranscriptionResult> {
  updateJob(jobId, { status: 'uploading', progress: 10 })

  const uploadUrl = await assemblyaiUploadFile(apiKey, file, signal)
  console.debug('[AssemblyAI] File uploaded:', uploadUrl.substring(0, 60) + '...')

  updateJob(jobId, { status: 'transcribing', progress: 30 })

  const singleLang = config.languageHints?.length === 1 ? config.languageHints[0] : undefined

  const transcriptId = await assemblyaiCreateTranscription(
    apiKey,
    uploadUrl,
    {
      language_code: singleLang,
      speaker_labels: config.enableSpeakerDiarization,
      speech_model: config.model || undefined,
    },
    signal,
  )
  console.debug('[AssemblyAI] Transcription created:', transcriptId)

  updateJob(jobId, { progress: 40 })

  const result = await assemblyaiWaitForCompletion(apiKey, transcriptId, signal, (status) => {
    const progressMap: Record<string, number> = { queued: 40, processing: 60 }
    updateJob(jobId, { progress: progressMap[status] ?? 50 })
  })

  updateJob(jobId, { progress: 90 })
  console.debug('[AssemblyAI] Transcription completed. Text length:', result.text?.length ?? 0, 'Words:', result.words?.length ?? 0)

  const transcript = result.text ?? ''
  const words = result.words ?? []
  const utterances = result.utterances ?? []
  const durationMs = (result.audio_duration ?? 0) * 1000

  if (!transcript && words.length === 0) {
    console.warn('[AssemblyAI] Empty transcription result. Full response:', JSON.stringify(result))
    throw new Error('AssemblyAI returned an empty transcription result. Please check the audio file or try a different provider.')
  }

  const tokens: TranscriptTokenData[] = words.length > 0
    ? assemblyaiWordsToTokens(words)
    : [{ text: transcript, isFinal: true as const, startMs: 0, endMs: durationMs }]

  const segments: TranscriptSegment[] = utterances.length > 0
    ? assemblyaiUtterancesToSegments(utterances)
    : [{ text: transcript.trim(), startMs: 0, endMs: durationMs, isFinal: true as const }]

  const speakers = assemblyaiExtractSpeakers(utterances)

  return { transcript, tokens, segments, speakers, durationMs }
}

/* ─── Volcengine result conversion ──────────────────────────── */

function volcWordsToTokens(words: VolcWord[]): TranscriptTokenData[] {
  return words.map((w) => ({
    text: w.text,
    isFinal: true as const,
    startMs: w.start_time,
    endMs: w.end_time,
    confidence: w.confidence,
  }))
}

function volcUtterancesToSegments(utterances: VolcUtterance[]): TranscriptSegment[] {
  return utterances.map((u) => ({
    text: u.text,
    startMs: u.start_time,
    endMs: u.end_time,
    isFinal: true as const,
    speakerId: u.speaker,
  }))
}

function volcExtractSpeakers(utterances: VolcUtterance[]): TranscriptSpeaker[] {
  const speakerSet = new Set<string>()
  for (const u of utterances) {
    if (u.speaker) speakerSet.add(u.speaker)
  }
  return Array.from(speakerSet)
    .sort()
    .map((id) => ({ id, label: `Speaker ${id}` }))
}

async function executeVolc(
  file: File,
  config: FileTranscriptionConfig,
  appKey: string,
  accessKey: string,
  jobId: string,
  updateJob: (id: string, u: Record<string, unknown>) => void,
  signal: AbortSignal,
): Promise<TranscriptionResult> {
  updateJob(jobId, { status: 'uploading', progress: 20 })

  updateJob(jobId, { status: 'transcribing', progress: 40 })

  const response = await volcTranscribeFile(
    appKey,
    accessKey,
    file,
    {
      enableSpeakerInfo: config.enableSpeakerDiarization,
      enableItn: true,
      enablePunc: true,
      enableDdc: true,
    },
    signal,
  )

  updateJob(jobId, { progress: 90 })

  const transcript = response.result.text ?? ''
  const utterances = response.result.utterances ?? []
  const durationMs = response.audio_info.duration ?? 0

  console.debug('[Volcengine] Transcript length:', transcript.length, 'Utterances:', utterances.length, 'Duration:', durationMs)

  if (!transcript && utterances.length === 0) {
    console.warn('[Volcengine] Empty transcription result. Full response:', JSON.stringify(response))
    throwUserError('volcEmptyTranscript')
  }

  const allWords = utterances.flatMap((u) => u.words ?? [])
  const tokens: TranscriptTokenData[] = allWords.length > 0
    ? volcWordsToTokens(allWords)
    : [{ text: transcript, isFinal: true as const, startMs: 0, endMs: durationMs }]

  const segments: TranscriptSegment[] = utterances.length > 0
    ? volcUtterancesToSegments(utterances)
    : [{ text: transcript.trim(), startMs: 0, endMs: durationMs, isFinal: true as const }]

  const speakers = volcExtractSpeakers(utterances)

  return { transcript, tokens, segments, speakers, durationMs }
}

/* ─── Local whisper.cpp runtime ────────────────────────────── */

async function executeWhisperCpp(
  file: File,
  config: FileTranscriptionConfig,
  providerConfig: ProviderConfigData,
  jobId: string,
  updateJob: (id: string, u: Record<string, unknown>) => void,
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

/* ─── 60db (REST /stt) ─────────────────────────────────────── */

async function executeSixtydb(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: (id: string, u: Record<string, unknown>) => void,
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

/* ─── Deepgram helpers ─────────────────────────────────────── */

function parseDeepgramResponse(response: import('../utils/deepgramFileApi').DeepgramFileTranscriptionResponse) {
  const channel = response.results.channels[0]
  const alt = channel?.alternatives[0]
  const transcript = alt?.transcript ?? ''
  const words = alt?.words ?? []
  const utterances = response.results.utterances ?? []

  const tokens: TranscriptTokenData[] = words.length > 0
    ? deepgramWordsToTokens(words)
    : transcript
      ? [{ text: transcript, isFinal: true as const, startMs: 0, endMs: (response.metadata.duration ?? 0) * 1000 }]
      : []

  const segments: TranscriptSegment[] = utterances.length > 0
    ? deepgramUtterancesToSegments(utterances)
    : transcript
      ? [{ text: transcript.trim(), startMs: 0, endMs: (response.metadata.duration ?? 0) * 1000, isFinal: true as const }]
      : []

  const speakers = deepgramExtractSpeakers(utterances)
  const durationMs = (response.metadata.duration ?? 0) * 1000

  return { transcript, tokens, segments, speakers, durationMs, words, utterances }
}

async function executeDeepgram(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: (id: string, u: Record<string, unknown>) => void,
  signal: AbortSignal,
): Promise<TranscriptionResult> {
  updateJob(jobId, { status: 'uploading', progress: 20 })

  const requestedModel = config.model || 'nova-3'

  updateJob(jobId, { status: 'transcribing', progress: 40 })
  let response = await deepgramTranscribeFile(
    apiKey,
    file,
    {
      model: requestedModel,
      diarize: config.enableSpeakerDiarization,
      punctuate: true,
      utterances: true,
      smartFormat: true,
    },
    signal,
  )

  updateJob(jobId, { progress: 80 })

  let parsed = parseDeepgramResponse(response)

  console.debug('[Deepgram] model:', requestedModel, 'transcript length:', parsed.transcript.length, 'words:', parsed.words.length)

  if (!parsed.transcript && parsed.words.length === 0 && requestedModel.startsWith('nova')) {
    console.warn('[Deepgram] Nova returned empty result, retrying with whisper-large model...')
    updateJob(jobId, { status: 'transcribing', progress: 50 })

    response = await deepgramTranscribeFile(
      apiKey,
      file,
      {
        model: 'whisper-large',
        diarize: config.enableSpeakerDiarization,
        punctuate: true,
        utterances: true,
        smartFormat: true,
      },
      signal,
    )

    updateJob(jobId, { progress: 90 })
    parsed = parseDeepgramResponse(response)
    console.debug('[Deepgram] whisper-large fallback result: transcript length:', parsed.transcript.length, 'words:', parsed.words.length)
  }

  if (!parsed.transcript && parsed.words.length === 0) {
    console.warn('[Deepgram] Empty transcription result after all attempts. Full response:', JSON.stringify(response))
    throw new Error('Deepgram returned an empty transcription result. Please check the audio file or try a different provider.')
  }

  return {
    transcript: parsed.transcript,
    tokens: parsed.tokens,
    segments: parsed.segments,
    speakers: parsed.speakers,
    durationMs: parsed.durationMs,
  }
}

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
        let result: TranscriptionResult

        if (providerId === 'groq') {
          result = await executeGroq(file, config, apiKey!, jobId, updateJob, controller.signal)
        } else if (providerId === 'mistral') {
          result = await executeMistral(file, config, apiKey!, jobId, updateJob, controller.signal)
        } else if (providerId === 'siliconflow') {
          result = await executeSiliconFlow(file, config, apiKey!, jobId, updateJob, controller.signal)
        } else if (providerId === 'cloudflare') {
          const apiToken = providerConfig?.apiToken as string
          const accountId = providerConfig?.accountId as string
          result = await executeCloudflare(file, config, apiToken, accountId, jobId, updateJob, controller.signal)
        } else if (providerId === 'gladia') {
          const fileModel = resolveGladiaFileModel(providerConfig?.fileModel)
          result = await executeGladia(file, config, apiKey!, jobId, updateJob, controller.signal, fileModel)
        } else if (providerId === 'elevenlabs') {
          result = await executeElevenLabs(file, config, apiKey!, jobId, updateJob, controller.signal)
        } else if (providerId === 'deepgram') {
          result = await executeDeepgram(file, config, apiKey!, jobId, updateJob, controller.signal)
        } else if (providerId === 'assemblyai') {
          result = await executeAssemblyAI(file, config, apiKey!, jobId, updateJob, controller.signal)
        } else if (providerId === 'volc') {
          const volcAppKey = providerConfig?.appKey as string
          const volcAccessKey = providerConfig?.accessKey as string
          result = await executeVolc(file, config, volcAppKey, volcAccessKey, jobId, updateJob, controller.signal)
        } else if (providerId === 'local_openai' || providerId === 'sensevoice') {
          const rawBaseUrl = providerConfig?.baseUrl as string | undefined
          const defaultBase = providerId === 'sensevoice' ? 'http://127.0.0.1:8000' : LOCAL_OPENAI_DEFAULT_BASE_URL
          const baseUrl = (rawBaseUrl?.trim() || defaultBase).replace(/\/+$/, '')
          const model = providerId === 'sensevoice'
            ? resolveSenseVoiceModel(providerConfig?.model)
            : (providerConfig?.model as string)?.trim() || LOCAL_OPENAI_DEFAULT_MODEL
          const localApiKey = (providerConfig?.apiKey as string)?.trim() || undefined
          result = await executeLocalOpenAI(file, config, baseUrl, model, localApiKey, jobId, updateJob, controller.signal)
        } else if (providerId === 'local_whisper_cpp') {
          result = await executeWhisperCpp(file, config, providerConfig, jobId, updateJob, controller.signal)
        } else if (providerId === 'sixtydb') {
          result = await executeSixtydb(file, config, apiKey!, jobId, updateJob, controller.signal)
        } else if (providerId === 'soniox') {
          result = await executeSoniox(file, config, apiKey!, jobId, updateJob, controller.signal)
        } else {
          // Unreachable while FILE_TRANSCRIPTION_PROVIDER_IDS matches the
          // branches above; never fall back to another vendor's API (#17).
          throwUserError('fileTranscriptionUnsupported', undefined, providerId)
        }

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

        const currentSessions = useSessionStore.getState().sessions
        sessionRepository.replaceAllSessions([completedSession, ...currentSessions])
        useSessionStore.setState({ sessions: [completedSession, ...currentSessions] })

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
    if (provider !== 'soniox' && provider !== 'gladia') return
    const transcriptionId = provider === 'soniox'
      ? job.sonioxTranscriptionId
      : job.gladiaTranscriptionId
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
        } else {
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

        const currentSessions = useSessionStore.getState().sessions
        sessionRepository.replaceAllSessions([completedSession, ...currentSessions])
        useSessionStore.setState({ sessions: [completedSession, ...currentSessions] })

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
