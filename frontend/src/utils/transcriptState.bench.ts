import { bench, describe } from 'vitest'
import type { TranscriptToken } from '../types/asr'
import {
  applyTranscriptEvent,
  buildSegmentsFromTokens,
  buildSpeakersFromTokens,
  createEmptyTranscriptRuntimeState,
} from './transcriptState'

function makeTokens(count: number): TranscriptToken[] {
  return Array.from({ length: count }, (_, index) => ({
    text: '测试词',
    isFinal: true,
    startMs: index * 100,
    endMs: index * 100 + 100,
    speaker: 'speaker_1',
    language: 'zh',
  }))
}

function createState(tokenCount: number) {
  const tokens = makeTokens(tokenCount)
  return {
    ...createEmptyTranscriptRuntimeState(),
    finalTokens: tokens,
    finalTokensText: '测试词'.repeat(tokenCount),
    finalTranscript: 'x'.repeat(tokenCount * 3),
    currentTranscript: 'x'.repeat(tokenCount * 3),
    currentSegments: buildSegmentsFromTokens(tokens),
    currentSpeakers: buildSpeakersFromTokens(tokens),
  }
}

describe('transcript reducer', () => {
  for (const count of [5_000, 20_000, 36_000]) {
    const state = createState(count)
    const incoming = makeTokens(5)
    bench(`incremental token event at ${count} final tokens`, () => {
      applyTranscriptEvent(state, { type: 'tokens', tokens: incoming })
    })
  }
})
