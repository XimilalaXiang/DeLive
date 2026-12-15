import type { FileTranscriptionConfig } from '../types/fileTranscription'
import type { TranscriptTokenData, TranscriptSegment, TranscriptSpeaker } from '../types'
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


