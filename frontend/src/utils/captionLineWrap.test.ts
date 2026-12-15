import { describe, expect, it } from 'vitest'
import {
  appendCaptionText,
  wrapCaptionIncremental,
  wrapCaptionText,
  type CaptionWrapCache,
} from './captionLineWrap'

function createMeasureText(charWidth: number) {
  return (text: string) => Array.from(text).length * charWidth
}

describe('wrapCaptionText', () => {
  it('wraps text in visual order from the start', () => {
    const lines = wrapCaptionText('hello world again', {
      maxLines: 3,
      maxWidth: 60,
      measureText: createMeasureText(10),
    })

    expect(lines).toEqual(['hello', 'world', 'again'])
  })

  it('keeps only the last N wrapped lines', () => {
    const lines = wrapCaptionText('one two three four five six', {
      maxLines: 2,
      maxWidth: 50,
      measureText: createMeasureText(10),
    })

    expect(lines).toEqual(['five', 'six'])
  })

  it('splits oversized words when they exceed the available width', () => {
    const lines = wrapCaptionText('OpenCloudFolder', {
      maxLines: 4,
      maxWidth: 50,
      measureText: createMeasureText(10),
    })

    expect(lines).toEqual(['OpenC', 'loudF', 'older'])
  })

  it('respects explicit line breaks', () => {
    const lines = wrapCaptionText('line1\nline2', {
      maxLines: 3,
      maxWidth: 100,
      measureText: createMeasureText(10),
    })

    expect(lines).toEqual(['line1', 'line2'])
  })
})

describe('appendCaptionText', () => {
  it('appends active text to the last visible line before creating a new line', () => {
    const lines = appendCaptionText(['hello'], ' world', {
      maxLines: 2,
      maxWidth: 120,
      measureText: createMeasureText(10),
    })

    expect(lines).toEqual(['hello world'])
  })

  it('pushes overflow into a new line while preserving visual order', () => {
    const lines = appendCaptionText(['hello'], ' world again', {
      maxLines: 2,
      maxWidth: 110,
      measureText: createMeasureText(10),
    })

    expect(lines).toEqual(['hello', 'world again'])
  })

  it('drops older lines once maxLines is exceeded', () => {
    const lines = appendCaptionText(['line1', 'line2'], ' line3', {
      maxLines: 2,
      maxWidth: 60,
      measureText: createMeasureText(10),
    })

    expect(lines).toEqual(['line2', 'line3'])
  })
})

describe('wrapCaptionIncremental', () => {
  it('matches a full re-wrap as stable text grows', () => {
    const options = {
      maxLines: 2,
      maxWidth: 60,
      measureText: createMeasureText(10),
      font: '16px sans-serif',
    }
    const chunks = ['hello ', 'world ', 'this is ', 'a long ', 'caption ', 'test']
    let stableText = ''
    let cache: CaptionWrapCache | null = null

    for (const chunk of chunks) {
      stableText += chunk
      const result = wrapCaptionIncremental(stableText, '', options, cache)
      cache = result.cache
      expect(result.lines).toEqual(wrapCaptionText(stableText, options))
    }

    const withActive = wrapCaptionIncremental(stableText, ' now', options, cache)
    expect(withActive.lines).toEqual(
      appendCaptionText(wrapCaptionText(stableText, options), ' now', options),
    )
  })

  it('rebuilds when stable text is replaced instead of appended', () => {
    const options = {
      maxLines: 2,
      maxWidth: 60,
      measureText: createMeasureText(10),
      font: '16px sans-serif',
    }
    const first = wrapCaptionIncremental('first caption', '', options, null)
    const second = wrapCaptionIncremental('second caption', '', options, first.cache)

    expect(second.lines).toEqual(wrapCaptionText('second caption', options))
  })
})
