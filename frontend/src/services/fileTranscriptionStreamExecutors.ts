import { throwUserError } from '../utils/userErrors'
import type { FileTranscriptionConfig } from '../types/fileTranscription'
import type { TranscriptTokenData, TranscriptSegment, TranscriptSpeaker } from '../types'
import type { UpdateJob, TranscriptionResult } from './fileTranscriptionTypes'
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


export async function executeElevenLabs(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: UpdateJob,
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


export async function executeDeepgram(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: UpdateJob,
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


export function assemblyaiWordsToTokens(words: AssemblyAIWord[]): TranscriptTokenData[] {
  return words.map((w) => ({
    text: w.text,
    isFinal: true as const,
    startMs: w.start,
    endMs: w.end,
    confidence: w.confidence,
    speaker: w.speaker ?? undefined,
  }))
}


export function assemblyaiUtterancesToSegments(utterances: AssemblyAIUtterance[]): TranscriptSegment[] {
  return utterances.map((u) => ({
    text: u.text,
    startMs: u.start,
    endMs: u.end,
    isFinal: true as const,
    speakerId: u.speaker,
  }))
}


export function assemblyaiExtractSpeakers(utterances: AssemblyAIUtterance[]): TranscriptSpeaker[] {
  const speakerSet = new Set<string>()
  for (const u of utterances) {
    if (u.speaker) speakerSet.add(u.speaker)
  }
  return Array.from(speakerSet)
    .sort()
    .map((id) => ({ id, label: `Speaker ${id}` }))
}


export async function executeAssemblyAI(
  file: File,
  config: FileTranscriptionConfig,
  apiKey: string,
  jobId: string,
  updateJob: UpdateJob,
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

  updateJob(jobId, { assemblyaiTranscriptionId: transcriptId, progress: 40 })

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


export async function executeVolc(
  file: File,
  config: FileTranscriptionConfig,
  appKey: string,
  accessKey: string,
  jobId: string,
  updateJob: UpdateJob,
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

