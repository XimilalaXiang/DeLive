import { throwUserError } from '../utils/userErrors'
import type { FileTranscriptionConfig } from '../types/fileTranscription'
import type { UpdateJob, TranscriptionResult } from './fileTranscriptionTypes'
import { executeGladia, executeSoniox } from './fileTranscriptionAsyncExecutors'
import {
  executeCloudflare,
  executeGroq,
  executeMistral,
  executeSiliconFlow,
} from './fileTranscriptionHttpExecutors'
import {
  executeLocalOpenAI,
  executeSixtydb,
  executeWhisperCpp,
} from './fileTranscriptionLocalExecutors'
import {
  executeAssemblyAI,
  executeDeepgram,
  executeElevenLabs,
  executeVolc,
} from './fileTranscriptionStreamExecutors'
import { resolveGladiaFileModel } from '../types/asr/vendors/gladia'
import {
  LOCAL_OPENAI_DEFAULT_BASE_URL,
  LOCAL_OPENAI_DEFAULT_MODEL,
} from '../types/asr/vendors/localOpenAI'
import { resolveSenseVoiceModel } from '../types/asr/vendors/sensevoice'
import type { ProviderConfigData } from '../types'

/* ─── Soniox result conversion ──────────────────────────────── */




/* ─── Mistral result conversion ─────────────────────────────── */




/* ─── Groq result conversion ───────────────────────────────── */



/* ─── Provider execution pipelines ──────────────────────────── */




/* ─── ElevenLabs result conversion ─────────────────────────── */






/* ─── Gladia result conversion ─────────────────────────────── */






/* ─── Local OpenAI-compatible file transcription ───────────── */


/* ─── Deepgram result conversion ───────────────────────────── */




/* ─── AssemblyAI result conversion ──────────────────────────── */





/* ─── Volcengine result conversion ──────────────────────────── */





/* ─── Local whisper.cpp runtime ────────────────────────────── */


/* ─── 60db (REST /stt) ─────────────────────────────────────── */


/* ─── Deepgram helpers ─────────────────────────────────────── */



/* ─── Provider execution dispatcher ─────────────────────────── */

export async function executeFileTranscription(
  providerId: FileTranscriptionConfig['provider'],
  file: File,
  config: FileTranscriptionConfig,
  providerConfig: ProviderConfigData,
  apiKey: string | undefined,
  jobId: string,
  updateJob: UpdateJob,
  signal: AbortSignal,
): Promise<TranscriptionResult> {
  if (providerId === 'groq') {
    return executeGroq(file, config, apiKey!, jobId, updateJob, signal)
  }
  if (providerId === 'mistral') {
    return executeMistral(file, config, apiKey!, jobId, updateJob, signal)
  }
  if (providerId === 'siliconflow') {
    return executeSiliconFlow(file, config, apiKey!, jobId, updateJob, signal)
  }
  if (providerId === 'cloudflare') {
    return executeCloudflare(
      file, config, providerConfig?.apiToken as string, providerConfig?.accountId as string, jobId, updateJob, signal,
    )
  }
  if (providerId === 'gladia') {
    return executeGladia(
      file, config, apiKey!, jobId, updateJob, signal, resolveGladiaFileModel(providerConfig?.fileModel),
    )
  }
  if (providerId === 'elevenlabs') {
    return executeElevenLabs(file, config, apiKey!, jobId, updateJob, signal)
  }
  if (providerId === 'deepgram') {
    return executeDeepgram(file, config, apiKey!, jobId, updateJob, signal)
  }
  if (providerId === 'assemblyai') {
    return executeAssemblyAI(file, config, apiKey!, jobId, updateJob, signal)
  }
  if (providerId === 'volc') {
    return executeVolc(
      file, config, providerConfig?.appKey as string, providerConfig?.accessKey as string, jobId, updateJob, signal,
    )
  }
  if (providerId === 'local_openai' || providerId === 'sensevoice') {
    const rawBaseUrl = providerConfig?.baseUrl as string | undefined
    const defaultBase = providerId === 'sensevoice' ? 'http://127.0.0.1:8000' : LOCAL_OPENAI_DEFAULT_BASE_URL
    const baseUrl = (rawBaseUrl?.trim() || defaultBase).replace(/\/+$/, '')
    const model = providerId === 'sensevoice'
      ? resolveSenseVoiceModel(providerConfig?.model)
      : (providerConfig?.model as string)?.trim() || LOCAL_OPENAI_DEFAULT_MODEL
    const localApiKey = (providerConfig?.apiKey as string)?.trim() || undefined
    return executeLocalOpenAI(file, config, baseUrl, model, localApiKey, jobId, updateJob, signal)
  }
  if (providerId === 'local_whisper_cpp') {
    return executeWhisperCpp(file, config, providerConfig, jobId, updateJob, signal)
  }
  if (providerId === 'sixtydb') {
    return executeSixtydb(file, config, apiKey!, jobId, updateJob, signal)
  }
  if (providerId === 'soniox') {
    return executeSoniox(file, config, apiKey!, jobId, updateJob, signal)
  }
  // Unreachable while FILE_TRANSCRIPTION_PROVIDER_IDS matches the branches above.
  throwUserError('fileTranscriptionUnsupported', undefined, providerId)
}
