import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CaptionBridge } from '../captionBridge'

const captionAppendText = vi.fn()

beforeEach(() => {
  captionAppendText.mockReset()
  ;(globalThis as unknown as { window: unknown }).window = {
    electronAPI: { captionAppendText },
  }
})

describe('CaptionBridge incremental updates', () => {
  it('sends only the stable delta after the first sync', () => {
    const bridge = new CaptionBridge()
    bridge.update('hello', 'wor', '', '')
    expect(captionAppendText).toHaveBeenLastCalledWith('hello', 'wor', false, '', '', true)

    bridge.update('hello world', '', '', '')
    expect(captionAppendText).toHaveBeenLastCalledWith(' world', '', true, '', '', false)
  })

  it('falls back to a reset when the transcript is replaced', () => {
    const bridge = new CaptionBridge()
    bridge.update('one', '', '', '')
    bridge.update('two', '', '', '')
    expect(captionAppendText).toHaveBeenLastCalledWith('two', '', true, '', '', true)
  })
})
