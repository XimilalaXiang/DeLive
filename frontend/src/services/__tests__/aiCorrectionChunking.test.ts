import { afterEach, describe, expect, it, vi } from 'vitest'
import { detectCorrectionIssues, splitCorrectionChunks } from '../aiCorrection'
import type { AppSettings, TranscriptSession } from '../../types'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('correction chunking', () => {
  it('splits long text while preserving all whitespace when reconstructed', () => {
    const text = `${'Hello world. '.repeat(2500)}\n\n${'Goodbye world. '.repeat(2500)}`
    const chunks = splitCorrectionChunks(text, 4000)
    expect(chunks.length).toBeGreaterThan(1)
    expect(chunks.map((chunk) => `${chunk.leading}${chunk.text}${chunk.trailing}`).join('')).toBe(text)
  })

  it('detects issues per chunk and deduplicates results', async () => {
    const body = JSON.stringify([{ originalText: 'typo', suggestedText: 'type', category: 'homophone' }])
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: body } }] }),
      text: async () => '',
    }))
    vi.stubGlobal('fetch', fetchMock)
    const session = { title: 'Long session', transcript: `${'Sentence one. '.repeat(2000)}` } as TranscriptSession
    const settings = {
      aiPostProcess: {
        enabled: true,
        baseUrl: 'http://localhost:11434/v1',
        model: 'test-model',
        promptLanguage: 'en',
      },
    } as unknown as AppSettings

    const result = await detectCorrectionIssues(session, settings)

    expect(fetchMock.mock.calls.length).toBeGreaterThan(1)
    expect(result.issues).toHaveLength(1)
    expect(result.issues[0].suggestedText).toBe('type')
  })
})
