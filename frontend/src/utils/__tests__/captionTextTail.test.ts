import { describe, expect, it } from 'vitest'
import { getCaptionTextTail } from '../../../../shared/captionTextTail'

describe('getCaptionTextTail', () => {
  it('keeps short text and returns the tail of long text', () => {
    expect(getCaptionTextTail('short', 10)).toBe('short')
    expect(getCaptionTextTail('0123456789abcdef', 5)).toBe('bcdef')
  })
})
