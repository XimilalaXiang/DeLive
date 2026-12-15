import type {
  AiFeatureKey,
  AiPostProcessConfig,
  AppSettings,
  TranscriptChapter,
  TranscriptMindMap,
  TranscriptPostProcess,
  TranscriptQaCitation,
  TranscriptSession,
} from '../types'
import { throwUserError, userErrorMessage } from '../utils/userErrors'
import { fetchWithTimeout } from '../utils/fetchWithTimeout'
import {
  MAX_TRANSCRIPT_CHARS,
  buildAskSystemPrompt,
  buildAskUserPrompt,
  buildChunkSummarySystemPrompt,
  buildChunkSummaryUserPrompt,
  buildMindMapSystemPrompt,
  buildMindMapUserPrompt,
  buildStructuredBriefingMessages,
  resolveTranscriptText,
  splitTranscriptForSummary,
} from './aiPrompts'

export { resolveTranscriptText, splitTranscriptForSummary } from './aiPrompts'

const DEFAULT_AI_BASE_URL = 'http://127.0.0.1:11434/v1'
const DEFAULT_PROMPT_LANGUAGE: NonNullable<AiPostProcessConfig['promptLanguage']> = 'zh'

interface ModelsApiResponse {
  data?: Array<{ id: string; created?: number; owned_by?: string }>
  object?: string
}

export async function fetchAvailableModels(
  baseUrl: string,
  apiKey?: string,
): Promise<string[]> {
  const url = `${baseUrl.replace(/\/+$/, '')}/models`
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (apiKey?.trim()) headers.Authorization = `Bearer ${apiKey.trim()}`

  const res = await fetchWithTimeout(url, { headers, signal: AbortSignal.timeout(15_000) })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(text || `HTTP ${res.status}`)
  }

  const payload = (await res.json()) as ModelsApiResponse
  const models = (payload.data ?? [])
    .map((m) => m.id)
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b))

  if (models.length === 0) throwUserError('apiNoModelsReturned')
  return models
}

export function resolveModelForFeature(
  config: AiPostProcessConfig,
  feature: AiFeatureKey,
): string {
  const assigned = config.modelAssignment?.[feature]
  if (assigned?.trim()) return assigned.trim()
  if (config.defaultModel?.trim()) return config.defaultModel.trim()
  if (config.model?.trim()) return config.model.trim()
  return ''
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>
    }
  }>
}

interface AiBriefingPayload {
  titleSuggestion?: unknown
  tagSuggestions?: unknown
  summary?: unknown
  actionItems?: unknown
  keywords?: unknown
  chapters?: unknown
}

interface SessionQaPayload {
  answer?: unknown
  citations?: unknown
}

interface SessionMindMapPayload {
  title?: unknown
  markdown?: unknown
}

export interface SessionBriefingResult {
  postProcess: TranscriptPostProcess
}

export interface SessionQaResult {
  answer: string
  citations?: TranscriptQaCitation[]
  model: string
}

export interface SessionMindMapResult {
  mindMap: TranscriptMindMap
}

function getAiConfig(settings: AppSettings): AiPostProcessConfig {
  return {
    enabled: false,
    provider: 'openai-compatible',
    baseUrl: DEFAULT_AI_BASE_URL,
    model: '',
    apiKey: '',
    promptLanguage: DEFAULT_PROMPT_LANGUAGE,
    ...(settings.aiPostProcess || {}),
  }
}

function normalizeStringArray(value: unknown, limit = 8): string[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }

  const normalized = value
    .map((item) => typeof item === 'string' ? item.trim() : '')
    .filter(Boolean)
  const unique = normalized.filter((item, index) => normalized.indexOf(item) === index).slice(0, limit)

  return unique.length > 0 ? unique : undefined
}

function normalizeChapter(value: unknown): TranscriptChapter | null {
  if (!value || typeof value !== 'object') {
    return null
  }

  const record = value as Record<string, unknown>
  const title = typeof record.title === 'string' ? record.title.trim() : ''
  if (!title) {
    return null
  }

  const summary = typeof record.summary === 'string' ? record.summary.trim() : undefined

  return {
    title,
    summary: summary || undefined,
  }
}

function normalizeQaCitation(value: unknown): TranscriptQaCitation | null {
  if (!value || typeof value !== 'object') {
    return null
  }

  const record = value as Record<string, unknown>
  const quote = typeof record.quote === 'string' ? record.quote.trim() : ''
  if (!quote) {
    return null
  }

  const speakerLabel = typeof record.speakerLabel === 'string'
    ? record.speakerLabel.trim()
    : ''

  return {
    quote,
    speakerLabel: speakerLabel || undefined,
  }
}

function normalizeBriefingPayload(payload: AiBriefingPayload, model: string): TranscriptPostProcess {
  const titleSuggestion = typeof payload.titleSuggestion === 'string'
    ? payload.titleSuggestion.trim()
    : undefined
  const tagSuggestions = normalizeStringArray(payload.tagSuggestions, 8)
  const summary = typeof payload.summary === 'string' ? payload.summary.trim() : undefined
  const actionItems = normalizeStringArray(payload.actionItems)
  const keywords = normalizeStringArray(payload.keywords, 12)
  const chapters = Array.isArray(payload.chapters)
    ? payload.chapters
      .map(normalizeChapter)
      .filter((chapter): chapter is TranscriptChapter => chapter !== null)
      .slice(0, 8)
    : undefined

  if (!summary && !actionItems?.length && !keywords?.length && !chapters?.length && !titleSuggestion && !tagSuggestions?.length) {
    throwUserError('aiNoStructuredResult')
  }

  return {
    titleSuggestion: titleSuggestion || undefined,
    tagSuggestions,
    summary,
    actionItems,
    keywords,
    chapters: chapters && chapters.length > 0 ? chapters : undefined,
    generatedAt: Date.now(),
    model,
    status: 'success',
    error: undefined,
  }
}

function normalizeQaPayload(payload: SessionQaPayload, model: string): SessionQaResult {
  const answer = typeof payload.answer === 'string' ? payload.answer.trim() : ''
  const citations = Array.isArray(payload.citations)
    ? payload.citations
      .map(normalizeQaCitation)
      .filter((citation): citation is TranscriptQaCitation => citation !== null)
      .slice(0, 5)
    : undefined

  if (!answer) {
    throwUserError('aiNoValidAnswer')
  }

  return {
    answer,
    citations: citations && citations.length > 0 ? citations : undefined,
    model,
  }
}

function normalizeMindMapPayload(payload: SessionMindMapPayload, model: string): TranscriptMindMap {
  const title = typeof payload.title === 'string' ? payload.title.trim() : ''
  const markdown = typeof payload.markdown === 'string' ? payload.markdown.trim() : ''

  if (!markdown) {
    throwUserError('aiNoMindMapMarkdown')
  }

  return {
    markdown,
    title: title || undefined,
    generatedAt: Date.now(),
    updatedAt: Date.now(),
    model,
    status: 'success',
    error: undefined,
  }
}

function extractTextContent(content: ChatCompletionResponse['choices']): string {
  const messageContent = content?.[0]?.message?.content
  if (typeof messageContent === 'string') {
    return messageContent.trim()
  }

  if (Array.isArray(messageContent)) {
    return messageContent
      .map((part) => part?.type === 'text' && typeof part.text === 'string' ? part.text : '')
      .join('\n')
      .trim()
  }

  return ''
}

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) {
    throwUserError('aiNoContent')
  }

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)
  if (fenced?.[1]) {
    return fenced[1].trim()
  }

  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start >= 0 && end > start) {
    return trimmed.slice(start, end + 1)
  }

  throwUserError('aiInvalidJson')
}

export function isAiPostProcessConfigured(settings: AppSettings): boolean {
  const config = getAiConfig(settings)
  return Boolean(
    config.enabled
    && config.baseUrl?.trim()
    && config.model?.trim(),
  )
}

export function parseAiBriefingResponse(raw: string, model: string): TranscriptPostProcess {
  const jsonText = extractJsonObject(raw)

  let parsed: AiBriefingPayload
  try {
    parsed = JSON.parse(jsonText) as AiBriefingPayload
  } catch {
    throwUserError('aiJsonParseFailed')
  }

  return normalizeBriefingPayload(parsed, model)
}

export function parseSessionQaResponse(raw: string, model: string): SessionQaResult {
  const jsonText = extractJsonObject(raw)

  let parsed: SessionQaPayload
  try {
    parsed = JSON.parse(jsonText) as SessionQaPayload
  } catch {
    throwUserError('aiJsonParseFailed')
  }

  return normalizeQaPayload(parsed, model)
}

export function parseSessionMindMapResponse(raw: string, model: string): TranscriptMindMap {
  const jsonText = extractJsonObject(raw)

  let parsed: SessionMindMapPayload
  try {
    parsed = JSON.parse(jsonText) as SessionMindMapPayload
  } catch {
    throwUserError('aiJsonParseFailed')
  }

  return normalizeMindMapPayload(parsed, model)
}


async function requestChatText(
  config: AiPostProcessConfig,
  baseUrl: string,
  model: string,
  messages: Array<{ role: 'system' | 'user'; content: string }>,
): Promise<string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (config.apiKey?.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`

  const response = await fetchWithTimeout(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ model, temperature: 0.2, messages }),
    signal: AbortSignal.timeout(120_000),
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(errorText || userErrorMessage('aiRequestFailed', undefined, response.status))
  }

  const payload = await response.json() as ChatCompletionResponse
  return extractTextContent(payload.choices)
}

export async function generateSessionBriefing(
  session: TranscriptSession,
  settings: AppSettings,
): Promise<SessionBriefingResult> {
  const config = getAiConfig(settings)
  const baseUrl = config.baseUrl?.trim().replace(/\/+$/, '') || DEFAULT_AI_BASE_URL
  const model = resolveModelForFeature(config, 'briefing')
  const promptLanguage = config.promptLanguage || DEFAULT_PROMPT_LANGUAGE

  if (!config.enabled) {
    throwUserError('aiPostProcessDisabled')
  }

  if (!model) {
    throwUserError('aiModelNotConfigured')
  }

  if (!session.transcript.trim()) {
    throwUserError('noTranscriptForAnalysis')
  }

  const transcript = resolveTranscriptText(session, config.preferCorrectedText)
  const chunks = transcript.length > MAX_TRANSCRIPT_CHARS
    ? splitTranscriptForSummary(transcript)
    : [transcript]
  let promptSession = session

  if (chunks.length > 1) {
    const summaries: string[] = []
    for (let index = 0; index < chunks.length; index += 1) {
      const summary = await requestChatText(config, baseUrl, model, [
        { role: 'system', content: buildChunkSummarySystemPrompt(promptLanguage) },
        {
          role: 'user',
          content: buildChunkSummaryUserPrompt(session.title, chunks[index], index + 1, chunks.length, promptLanguage),
        },
      ])
      summaries.push(`[${index + 1}/${chunks.length}] ${summary.trim()}`)
    }
    promptSession = {
      ...session,
      transcript: summaries.join('\n\n'),
      correction: undefined,
      translatedTranscript: undefined,
    }
  }

  const content = await requestChatText(
    config,
    baseUrl,
    model,
    buildStructuredBriefingMessages(promptSession, promptLanguage, config.preferCorrectedText),
  )
  const postProcess = parseAiBriefingResponse(content, model)

  return { postProcess }
}

export async function askQuestionForSession(
  session: TranscriptSession,
  question: string,
  settings: AppSettings,
  options?: { conversationId?: string },
): Promise<SessionQaResult> {
  const config = getAiConfig(settings)
  const baseUrl = config.baseUrl?.trim().replace(/\/+$/, '') || DEFAULT_AI_BASE_URL
  const model = resolveModelForFeature(config, 'chat')
  const promptLanguage = config.promptLanguage || DEFAULT_PROMPT_LANGUAGE
  const normalizedQuestion = question.trim()

  if (!config.enabled) {
    throwUserError('aiPostProcessDisabled')
  }

  if (!model) {
    throwUserError('aiModelNotConfigured')
  }

  if (!session.transcript.trim()) {
    throwUserError('noTranscriptForQa')
  }

  if (!normalizedQuestion) {
    throwUserError('enterQuestion')
  }

  const conversationId = options?.conversationId?.trim()

  const response = await fetchWithTimeout(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(config.apiKey?.trim() ? { Authorization: `Bearer ${config.apiKey.trim()}` } : {}),
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: buildAskSystemPrompt(promptLanguage) },
        {
          role: 'user',
          content: buildAskUserPrompt({
            ...session,
            askHistory: conversationId
              ? (session.askHistory || []).filter((turn) => (
                (turn.conversationId || 'default') === conversationId
              ))
              : session.askHistory,
          }, normalizedQuestion, promptLanguage, config.preferCorrectedText),
        },
      ],
    }),
    signal: AbortSignal.timeout(120_000),
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(errorText || userErrorMessage('aiRequestFailed', undefined, response.status))
  }

  const payload = await response.json() as ChatCompletionResponse
  const content = extractTextContent(payload.choices)
  return parseSessionQaResponse(content, model)
}

export interface AskStreamCallbacks {
  onChunk: (partialAnswer: string) => void
  onDone: (fullAnswer: string, result: SessionQaResult) => void
  onError: (error: Error) => void
}

export async function askQuestionForSessionStreaming(
  session: TranscriptSession,
  question: string,
  settings: AppSettings,
  callbacks: AskStreamCallbacks,
  options?: { conversationId?: string; signal?: AbortSignal },
): Promise<void> {
  const config = getAiConfig(settings)
  const baseUrl = config.baseUrl?.trim().replace(/\/+$/, '') || DEFAULT_AI_BASE_URL
  const model = resolveModelForFeature(config, 'chat')
  const promptLanguage = config.promptLanguage || DEFAULT_PROMPT_LANGUAGE
  const normalizedQuestion = question.trim()

  if (!config.enabled) throwUserError('aiPostProcessDisabled')
  if (!model) throwUserError('aiModelNotConfigured')
  if (!session.transcript.trim()) throwUserError('noTranscriptForQa')
  if (!normalizedQuestion) throwUserError('enterQuestion')

  const conversationId = options?.conversationId?.trim()
  const requestSignal = options?.signal
    ? AbortSignal.any([options.signal, AbortSignal.timeout(120_000)])
    : AbortSignal.timeout(120_000)

  const res = await fetchWithTimeout(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(config.apiKey?.trim() ? { Authorization: `Bearer ${config.apiKey.trim()}` } : {}),
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      stream: true,
      messages: [
        { role: 'system', content: buildAskSystemPrompt(promptLanguage) },
        {
          role: 'user',
          content: buildAskUserPrompt({
            ...session,
            askHistory: conversationId
              ? (session.askHistory || []).filter((turn) => (
                (turn.conversationId || 'default') === conversationId
              ))
              : session.askHistory,
          }, normalizedQuestion, promptLanguage, config.preferCorrectedText),
        },
      ],
    }),
    signal: requestSignal,
  })

  if (!res.ok) {
    const errorText = await res.text().catch(() => '')
    throw new Error(errorText || userErrorMessage('aiRequestFailed', undefined, res.status))
  }

  const reader = res.body?.getReader()
  if (!reader) throwUserError('responseBodyNotReadable')

  const decoder = new TextDecoder()
  let buffer = ''
  let fullText = ''

  const consumeLine = (line: string): void => {
    const trimmed = line.trim()
    if (!trimmed.startsWith('data:')) return
    const data = trimmed.slice(5).trim()
    if (data === '[DONE]') return

    try {
      const parsed = JSON.parse(data) as {
        choices?: Array<{ delta?: { content?: string } }>
      }
      const content = parsed.choices?.[0]?.delta?.content
      if (content) {
        fullText += content
        callbacks.onChunk(fullText)
      }
    } catch {
      // skip malformed JSON chunks
    }
  }

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) consumeLine(line)
    }

    // Flush the last line and any trailing decoded bytes that did not end in '\n'.
    buffer += decoder.decode()
    for (const line of buffer.split('\n')) consumeLine(line)

    const result = parseSessionQaResponse(fullText, model)
    callbacks.onDone(fullText, result)
  } catch (err) {
    callbacks.onError(err instanceof Error ? err : new Error(String(err)))
  } finally {
    reader.releaseLock()
  }
}

export async function generateSessionMindMap(
  session: TranscriptSession,
  settings: AppSettings,
): Promise<SessionMindMapResult> {
  const config = getAiConfig(settings)
  const baseUrl = config.baseUrl?.trim().replace(/\/+$/, '') || DEFAULT_AI_BASE_URL
  const model = resolveModelForFeature(config, 'mindmap')
  const promptLanguage = config.promptLanguage || DEFAULT_PROMPT_LANGUAGE

  if (!config.enabled) {
    throwUserError('aiPostProcessDisabled')
  }

  if (!model) {
    throwUserError('aiModelNotConfigured')
  }

  if (!session.transcript.trim()) {
    throwUserError('noTranscriptForMindMap')
  }

  const response = await fetchWithTimeout(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(config.apiKey?.trim() ? { Authorization: `Bearer ${config.apiKey.trim()}` } : {}),
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: buildMindMapSystemPrompt(promptLanguage) },
        { role: 'user', content: buildMindMapUserPrompt(session, promptLanguage, config.preferCorrectedText) },
      ],
    }),
    signal: AbortSignal.timeout(120_000),
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(errorText || userErrorMessage('aiRequestFailed', undefined, response.status))
  }

  const payload = await response.json() as ChatCompletionResponse
  const content = extractTextContent(payload.choices)
  const mindMap = parseSessionMindMapResponse(content, model)

  return { mindMap }
}
