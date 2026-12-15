import { describe, expect, it } from 'vitest'
import { splitTranscriptForSummary } from '../aiPostProcess'

describe('splitTranscriptForSummary', () => {
  it('returns a single chunk for short transcripts', () => {
    expect(splitTranscriptForSummary('short transcript', 100)).toEqual(['short transcript'])
  })

  it('splits long transcripts near sentence boundaries without losing content', () => {
    const sentence = 'This is a sentence with some words. '
    const transcript = sentence.repeat(200)
    const chunks = splitTranscriptForSummary(transcript, 500)
    expect(chunks.length).toBeGreaterThan(1)
    expect(chunks.every((chunk) => chunk.length <= 500)).toBe(true)
    expect(chunks.join('').replace(/\s+/g, '')).toBe(transcript.replace(/\s+/g, ''))
  })
})
