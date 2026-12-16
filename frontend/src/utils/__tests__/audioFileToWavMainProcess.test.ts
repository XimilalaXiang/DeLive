import { afterEach, describe, expect, it, vi } from 'vitest'
import { decodeFileToMonoWav } from '../audioFileToWav'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('decodeFileToMonoWav main-process path', () => {
  it('uses the Electron main process decoder when a File path is available', async () => {
    const wavBytes = new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0])
    const file = new File(['compressed audio'], 'meeting.mp3', { type: 'audio/mpeg' })
    const decodeAudioToWav = vi.fn(async () => ({
      ok: true,
      wav: wavBytes.buffer.slice(0),
      durationMs: 1234,
    }))
    vi.stubGlobal('window', {
      electronAPI: {
        getPathForFile: () => '/tmp/meeting.mp3',
        decodeAudioToWav,
      },
    })

    const result = await decodeFileToMonoWav(file, 16000)

    expect(decodeAudioToWav).toHaveBeenCalledWith('/tmp/meeting.mp3', 16000)
    expect(result.durationMs).toBe(1234)
    expect(result.wav.type).toBe('audio/wav')
  })
})
