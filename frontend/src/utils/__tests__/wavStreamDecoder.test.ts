import { describe, expect, it } from 'vitest'
import { buildPcmWavBlob } from '../pcmWav'
import { decodeWavToPcm16 } from '../wavStreamDecoder'

describe('decodeWavToPcm16', () => {
  it('decodes a 16 kHz mono PCM WAV without dropping samples', async () => {
    const samples = new Int16Array(16000)
    for (let i = 0; i < samples.length; i += 1) samples[i] = Math.round(Math.sin(i / 20) * 12000)
    const input = buildPcmWavBlob([samples.buffer], { sampleRate: 16000, channels: 1, bitsPerSample: 16 })
    const result = await decodeWavToPcm16(input)
    expect(result).not.toBeNull()
    expect(result?.durationMs).toBe(1000)
    expect(result?.wav.type).toBe('audio/wav')
    expect(result?.wav.size).toBe(44 + 16000 * 2)
  })

  it('resamples an 8 kHz WAV to 16 kHz', async () => {
    const samples = new Int16Array(8000).fill(1000)
    const input = buildPcmWavBlob([samples.buffer], { sampleRate: 8000, channels: 1, bitsPerSample: 16 })
    const result = await decodeWavToPcm16(input)
    expect(result).not.toBeNull()
    expect(result?.durationMs).toBe(1000)
    expect(result?.wav.size).toBe(44 + 16000 * 2)
  })

  it('returns null for non-wav input', async () => {
    expect(await decodeWavToPcm16(new Blob(['not audio']))).toBeNull()
  })
})
