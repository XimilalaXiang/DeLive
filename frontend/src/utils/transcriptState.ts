import type {
  TranscriptPostProcess,
  TranscriptSegment,
  TranscriptSpeaker,
} from '../types'
import type { TranscriptToken } from '../types/asr'

export interface TranscriptRuntimeState {
  finalTokens: TranscriptToken[]
  /** Concatenated text of finalTokens, maintained incrementally. */
  finalTokensText: string
  /** Text accumulated from non-token sources (final-text, config-change) before a token-based provider takes over */
  transcriptPrefix: string
  finalTranscript: string
  nonFinalTranscript: string
  currentTranscript: string
  finalTranslatedTranscript: string
  nonFinalTranslatedTranscript: string
  currentTranslatedTranscript: string
  currentSegments: TranscriptSegment[]
  currentSpeakers: TranscriptSpeaker[]
  currentPostProcess?: TranscriptPostProcess
}

export type TranscriptRuntimeStateShape = Pick<
  TranscriptRuntimeState,
  | 'finalTokens'
  | 'finalTokensText'
  | 'transcriptPrefix'
  | 'finalTranscript'
  | 'nonFinalTranscript'
  | 'currentTranscript'
  | 'finalTranslatedTranscript'
  | 'nonFinalTranslatedTranscript'
  | 'currentTranslatedTranscript'
  | 'currentSegments'
  | 'currentSpeakers'
  | 'currentPostProcess'
>

export type TranscriptEvent =
  | { type: 'tokens'; tokens: TranscriptToken[] }
  | { type: 'partial-text'; text: string }
  | { type: 'final-text'; text: string }
  | { type: 'post-process'; patch: Partial<TranscriptPostProcess> }
  | { type: 'config-change'; description: string }

export function createEmptyTranscriptRuntimeState(): TranscriptRuntimeState {
  return {
    finalTokens: [],
    finalTokensText: '',
    transcriptPrefix: '',
    finalTranscript: '',
    nonFinalTranscript: '',
    currentTranscript: '',
    finalTranslatedTranscript: '',
    nonFinalTranslatedTranscript: '',
    currentTranslatedTranscript: '',
    currentSegments: [],
    currentSpeakers: [],
    currentPostProcess: undefined,
  }
}

export function selectTranscriptRuntimeState(source: TranscriptRuntimeStateShape): TranscriptRuntimeState {
  return {
    finalTokens: source.finalTokens,
    finalTokensText: source.finalTokensText,
    transcriptPrefix: source.transcriptPrefix,
    finalTranscript: source.finalTranscript,
    nonFinalTranscript: source.nonFinalTranscript,
    currentTranscript: source.currentTranscript,
    finalTranslatedTranscript: source.finalTranslatedTranscript,
    nonFinalTranslatedTranscript: source.nonFinalTranslatedTranscript,
    currentTranslatedTranscript: source.currentTranslatedTranscript,
    currentSegments: source.currentSegments,
    currentSpeakers: source.currentSpeakers,
    currentPostProcess: source.currentPostProcess,
  }
}

export function resolveTranscriptRuntimeState(
  base: TranscriptRuntimeState,
  overrides?: Partial<TranscriptRuntimeState>,
): TranscriptRuntimeState {
  return {
    ...base,
    ...overrides,
  }
}

export function buildSpeakersFromTokens(tokens: TranscriptToken[]): TranscriptSpeaker[] {
  const speakers = new Map<string, TranscriptSpeaker>()

  for (const token of tokens) {
    const speakerId = token.speaker?.trim()
    if (!speakerId || speakers.has(speakerId)) {
      continue
    }

    speakers.set(speakerId, {
      id: speakerId,
      label: speakerId,
      displayName: speakerId,
    })
  }

  return Array.from(speakers.values())
}

export function buildSegmentsFromTokens(tokens: TranscriptToken[]): TranscriptSegment[] {
  const segments: TranscriptSegment[] = []
  let currentSegment: TranscriptSegment | null = null

  for (const token of tokens) {
    if (!token.text) {
      continue
    }

    if (!currentSegment) {
      currentSegment = {
        text: token.text,
        startMs: token.startMs,
        endMs: token.endMs,
        speakerId: token.speaker,
        language: token.language,
        isFinal: true,
      }
      continue
    }

    const sameSpeaker = currentSegment.speakerId === token.speaker
    const sameLanguage = currentSegment.language === token.language

    if (sameSpeaker && sameLanguage) {
      currentSegment.text += token.text
      currentSegment.endMs = token.endMs ?? currentSegment.endMs
      continue
    }

    segments.push(currentSegment)
    currentSegment = {
      text: token.text,
      startMs: token.startMs,
      endMs: token.endMs,
      speakerId: token.speaker,
      language: token.language,
      isFinal: true,
    }
  }

  if (currentSegment) {
    segments.push(currentSegment)
  }

  return segments
}

function appendTokensToSegments(
  segments: TranscriptSegment[],
  tokens: TranscriptToken[],
): TranscriptSegment[] {
  if (tokens.length === 0) return segments

  const next = segments.slice()
  let currentSegment: TranscriptSegment | null = next.length > 0
    ? { ...next[next.length - 1] }
    : null
  if (currentSegment) {
    next[next.length - 1] = currentSegment
  }

  for (const token of tokens) {
    if (!token.text) continue

    if (!currentSegment) {
      currentSegment = {
        text: token.text,
        startMs: token.startMs,
        endMs: token.endMs,
        speakerId: token.speaker,
        language: token.language,
        isFinal: true,
      }
      next.push(currentSegment)
      continue
    }

    const sameSpeaker = currentSegment.speakerId === token.speaker
    const sameLanguage = currentSegment.language === token.language
    if (sameSpeaker && sameLanguage) {
      currentSegment.text += token.text
      currentSegment.endMs = token.endMs ?? currentSegment.endMs
      continue
    }

    currentSegment = {
      text: token.text,
      startMs: token.startMs,
      endMs: token.endMs,
      speakerId: token.speaker,
      language: token.language,
      isFinal: true,
    }
    next.push(currentSegment)
  }

  return next
}

function appendSpeakersForTokens(
  speakers: TranscriptSpeaker[],
  tokens: TranscriptToken[],
): TranscriptSpeaker[] {
  if (tokens.length === 0) return speakers

  const seen = new Set(speakers.map((speaker) => speaker.id))
  let next: TranscriptSpeaker[] | null = null

  for (const token of tokens) {
    const speakerId = token.speaker?.trim()
    if (!speakerId || seen.has(speakerId)) continue

    if (!next) {
      next = speakers.slice()
    }
    seen.add(speakerId)
    next.push({
      id: speakerId,
      label: speakerId,
      displayName: speakerId,
    })
  }

  return next ?? speakers
}

export function hasPostProcessContent(postProcess: TranscriptPostProcess | undefined): boolean {
  if (!postProcess) {
    return false
  }

  return Boolean(
    postProcess.summary?.trim()
    || postProcess.actionItems?.length
    || postProcess.keywords?.length
    || postProcess.chapters?.length
    || postProcess.titleSuggestion?.trim()
    || postProcess.tagSuggestions?.length,
  )
}

export function applyTranscriptEvent(
  state: TranscriptRuntimeState,
  event: TranscriptEvent,
): TranscriptRuntimeState {
  switch (event.type) {
    case 'tokens': {
      const addedFinalTokens: TranscriptToken[] = []
      let addedFinalText = ''
      let nonFinalText = ''
      let translatedNonFinalText = ''
      let translatedFinalText = state.finalTranslatedTranscript

      for (const token of event.tokens) {
        if (!token.text) {
          continue
        }

        if (token.translationStatus === 'translation') {
          if (token.isFinal) {
            translatedFinalText += token.text
          } else {
            translatedNonFinalText += token.text
          }
          continue
        }

        if (token.isFinal) {
          const finalToken = {
            ...token,
            isFinal: true,
          }
          addedFinalTokens.push(finalToken)
          addedFinalText += token.text
        } else {
          nonFinalText += token.text
        }
      }

      // finalTokens is an append-only in-memory buffer. Copying the full
      // array on every final token made long sessions O(N²); no UI selector
      // reads finalTokens directly, snapshots materialize it periodically.
      const hasExistingTokens = state.finalTokens.length > 0
      const finalTokens = state.finalTokens
      if (addedFinalTokens.length > 0) finalTokens.push(...addedFinalTokens)
      const finalTokensText = state.finalTokensText + addedFinalText
      const finalText = state.transcriptPrefix + finalTokensText
      const currentTranscript = finalText + nonFinalText
      const currentTranslatedTranscript = translatedFinalText + translatedNonFinalText
      const baseSegments = hasExistingTokens ? state.currentSegments : []
      const baseSpeakers = hasExistingTokens ? state.currentSpeakers : []
      const shouldRebuildSegments = hasExistingTokens && state.currentSegments.length === 0
      const shouldRebuildSpeakers = hasExistingTokens && state.currentSpeakers.length === 0

      return {
        ...state,
        finalTokens,
        finalTokensText,
        finalTranscript: finalText,
        nonFinalTranscript: nonFinalText,
        currentTranscript,
        finalTranslatedTranscript: translatedFinalText,
        nonFinalTranslatedTranscript: translatedNonFinalText,
        currentTranslatedTranscript,
        currentSegments: shouldRebuildSegments
          ? buildSegmentsFromTokens(finalTokens)
          : appendTokensToSegments(baseSegments, addedFinalTokens),
        currentSpeakers: shouldRebuildSpeakers
          ? buildSpeakersFromTokens(finalTokens)
          : appendSpeakersForTokens(baseSpeakers, addedFinalTokens),
      }
    }

    case 'partial-text': {
      const nonFinalTranscript = event.text
      return {
        ...state,
        nonFinalTranscript,
        currentTranscript: state.finalTranscript + nonFinalTranscript,
      }
    }

    case 'final-text': {
      if (!event.text) {
        return {
          ...state,
          nonFinalTranscript: '',
          currentTranscript: state.finalTranscript,
        }
      }

      const finalTranscript = state.finalTranscript + event.text
      return {
        ...state,
        finalTranscript,
        nonFinalTranscript: '',
        currentTranscript: finalTranscript,
      }
    }

    case 'post-process': {
      const hasPatchContent = hasPostProcessContent(event.patch as TranscriptPostProcess)
      if (!hasPatchContent && !event.patch.generatedAt && !event.patch.model) {
        return state
      }

      return {
        ...state,
        currentPostProcess: {
          ...state.currentPostProcess,
          ...event.patch,
          generatedAt: event.patch.generatedAt ?? Date.now(),
        },
      }
    }

    case 'config-change': {
      const marker = `\n\n--- ${event.description} ---\n\n`
      const snapshotBase = state.currentTranscript || state.finalTranscript
      const finalTranscript = snapshotBase + marker
      return {
        ...state,
        transcriptPrefix: finalTranscript,
        finalTokens: [],
        finalTokensText: '',
        finalTranscript,
        nonFinalTranscript: '',
        currentTranscript: finalTranscript,
        currentSegments: [],
        currentSpeakers: [],
      }
    }
  }
}
