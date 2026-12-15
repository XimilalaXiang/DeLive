import { throwUserError } from '../utils/userErrors'
import type { TranscriptTokenData, TranscriptSegment, TranscriptSpeaker } from '../types'
import type { FileTranscriptionConfig } from '../types/fileTranscription'
import {
  uploadFile as sonioxUploadFile,
  createTranscription as sonioxCreateTranscription,
  waitForCompletion as sonioxWaitForCompletion,
  deleteTranscription as sonioxDeleteTranscription,
  deleteFile as sonioxDeleteFile,
  type SonioxTranscriptToken,
} from '../utils/sonioxAsyncApi'
import {
  uploadFile as gladiaUploadFile,
  createTranscription as gladiaCreateTranscription,
  waitForCompletion as gladiaWaitForCompletion,
  type GladiaUtterance,
} from '../utils/gladiaFileApi'
import type { UpdateJob, TranscriptionResult } from './fileTranscriptionTypes'

export function sonioxTokenToStoredToken(t: SonioxTranscriptToken): TranscriptTokenData {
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


export function buildSegmentsFromTokens(tokens: TranscriptTokenData[]): TranscriptSegment[] {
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


export function extractSpeakers(tokens: TranscriptTokenData[]): TranscriptSpeaker[] {
  const ids = new Set<string>()
  for (const t of tokens) {
    if (t.speaker) ids.add(t.speaker)
  }
  return Array.from(ids).map((id) => ({ id, label: id }))
}


export async function executeSoniox(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: UpdateJob,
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


export function gladiaUtterancesToTokens(utterances: GladiaUtterance[]): TranscriptTokenData[] {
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


export function gladiaUtterancesToSegments(utterances: GladiaUtterance[]): TranscriptSegment[] {
  return utterances.map((u) => ({
    text: u.text.trim(),
    startMs: Math.round(u.start * 1000),
    endMs: Math.round(u.end * 1000),
    speakerId: u.speaker != null ? `speaker_${u.speaker}` : undefined,
    language: u.language,
    isFinal: true,
  }))
}


export function gladiaExtractSpeakers(utterances: GladiaUtterance[]): TranscriptSpeaker[] {
  const ids = new Set<string>()
  for (const u of utterances) {
    if (u.speaker != null) ids.add(`speaker_${u.speaker}`)
  }
  return Array.from(ids).map((id) => ({ id, label: id }))
}


export async function executeGladia(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: UpdateJob,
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

