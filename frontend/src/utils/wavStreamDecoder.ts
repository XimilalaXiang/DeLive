import { buildPcmWavBlob } from './pcmWav'

export interface StreamingWavDecodeResult {
  wav: Blob
  durationMs: number
}

export const STREAMING_WAV_THRESHOLD_BYTES = 32 * 1024 * 1024

interface WavFormat {
  channels: number
  sampleRate: number
  bitsPerSample: number
  blockAlign: number
  dataOffset: number
  dataSize: number
}

function fourCC(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  )
}

async function readWavFormat(file: Blob): Promise<WavFormat | null> {
  if (file.size < 44) return null
  const headerSize = Math.min(file.size, 64 * 1024)
  const view = new DataView(await file.slice(0, headerSize).arrayBuffer())
  if (fourCC(view, 0) !== 'RIFF' || fourCC(view, 8) !== 'WAVE') return null

  let format: Omit<WavFormat, 'dataOffset' | 'dataSize'> | null = null
  let dataOffset = -1
  let dataSize = 0
  let offset = 12

  while (offset + 8 <= headerSize) {
    const id = fourCC(view, offset)
    const size = view.getUint32(offset + 4, true)
    const body = offset + 8
    if (id === 'fmt ' && body + 16 <= headerSize) {
      const audioFormat = view.getUint16(body, true)
      if (audioFormat !== 1) return null
      const channels = view.getUint16(body + 2, true)
      const sampleRate = view.getUint32(body + 4, true)
      const blockAlign = view.getUint16(body + 12, true)
      const bitsPerSample = view.getUint16(body + 14, true)
      if (channels < 1 || sampleRate < 8000 || bitsPerSample !== 16 || blockAlign !== channels * 2) {
        return null
      }
      format = { channels, sampleRate, bitsPerSample, blockAlign }
    } else if (id === 'data') {
      dataOffset = body
      dataSize = size === 0xFFFFFFFF ? Math.max(0, file.size - body) : size
      if (dataOffset + dataSize > file.size) dataSize = Math.max(0, file.size - dataOffset)
      break
    }
    offset = body + size + (size % 2)
  }

  if (!format || dataOffset < 0) return null
  dataSize -= dataSize % format.blockAlign
  if (dataSize <= 0) return null
  return { ...format, dataOffset, dataSize }
}

/**
 * Memory-bounded WAV decode for large 16-bit PCM WAV files. Reads the file in
 * slices, downmixes and linearly resamples to mono 16 kHz, then builds a WAV
 * Blob. Returns null when the input is not a supported PCM16 WAV so callers can
 * fall back to decodeAudioData.
 */
export async function decodeWavToPcm16(
  file: Blob,
  targetSampleRate = 16000,
): Promise<StreamingWavDecodeResult | null> {
  const format = await readWavFormat(file)
  if (!format) return null

  const ratio = format.sampleRate / targetSampleRate
  const frameBytes = format.blockAlign
  const chunkBytes = Math.max(frameBytes, Math.floor((1024 * 1024) / frameBytes) * frameBytes)
  const end = format.dataOffset + format.dataSize

  const outputChunks: ArrayBuffer[] = []
  const output = new Int16Array(8192)
  let outputLength = 0
  let previousSample = 0
  let hasPrevious = false
  let nextOutputSample = 0
  let globalSample = 0

  const flush = () => {
    if (outputLength > 0) {
      outputChunks.push(output.slice(0, outputLength).buffer)
      outputLength = 0
    }
  }

  const emit = (sample: number) => {
    const clamped = Math.max(-1, Math.min(1, sample))
    output[outputLength] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff
    outputLength += 1
    if (outputLength === output.length) flush()
  }

  for (let offset = format.dataOffset; offset < end; offset += chunkBytes) {
    const sliceEnd = Math.min(offset + chunkBytes, end)
    const buffer = await file.slice(offset, sliceEnd).arrayBuffer()
    const view = new DataView(buffer)
    const frames = Math.floor(buffer.byteLength / frameBytes)

    for (let frame = 0; frame < frames; frame += 1) {
      let sum = 0
      const base = frame * frameBytes
      for (let channel = 0; channel < format.channels; channel += 1) {
        sum += view.getInt16(base + channel * 2, true)
      }
      const sample = sum / (format.channels * 32768)
      const previous = hasPrevious ? previousSample : sample
      const currentIndex = globalSample + frame

      while (nextOutputSample <= currentIndex) {
        const fraction = currentIndex === 0
          ? 1
          : Math.min(1, Math.max(0, nextOutputSample - (currentIndex - 1)))
        emit(previous + (sample - previous) * fraction)
        nextOutputSample += ratio
      }
      previousSample = sample
      hasPrevious = true
    }
    globalSample += frames
  }
  while (nextOutputSample < globalSample) {
    emit(previousSample)
    nextOutputSample += ratio
  }
  flush()

  const durationMs = Math.round((globalSample / format.sampleRate) * 1000)
  const wav = buildPcmWavBlob(outputChunks, {
    sampleRate: targetSampleRate,
    channels: 1,
    bitsPerSample: 16,
  })
  return { wav, durationMs }
}
