import type { ProviderConfigData } from '../types'

export type ProviderConfigTester = (config: ProviderConfigData) => Promise<void>

export function createSilentWavBlob(durationMs = 500, sampleRate = 16000): Blob {
  const sampleCount = Math.max(1, Math.floor(sampleRate * durationMs / 1000))
  const pcmSize = sampleCount * 2
  const buffer = new ArrayBuffer(44 + pcmSize)
  const view = new DataView(buffer)

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i))
    }
  }

  writeAscii(0, 'RIFF')
  view.setUint32(4, 36 + pcmSize, true)
  writeAscii(8, 'WAVE')
  writeAscii(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeAscii(36, 'data')
  view.setUint32(40, pcmSize, true)

  return new Blob([buffer], { type: 'audio/wav' })
}
