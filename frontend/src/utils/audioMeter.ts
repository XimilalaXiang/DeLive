export interface AudioMeterOptions {
  floorDb?: number
  ceilingDb?: number
  attack?: number
  release?: number
}

/**
 * Convert an AnalyserNode time-domain buffer into a smoothed 0..1 level.
 * RMS + dB works much better for a recording meter than raw frequency bins,
 * which are dominated by low frequencies and produce a static falling shape.
 */
export function computeAudioLevel(
  samples: Uint8Array,
  previousLevel = 0,
  options: AudioMeterOptions = {},
): number {
  if (samples.length === 0) return previousLevel

  let sumSquares = 0
  for (let i = 0; i < samples.length; i += 1) {
    const normalized = (samples[i] - 128) / 128
    sumSquares += normalized * normalized
  }
  const rms = Math.sqrt(sumSquares / samples.length)
  const db = 20 * Math.log10(Math.max(rms, 1e-6))
  const floorDb = options.floorDb ?? -55
  const ceilingDb = options.ceilingDb ?? -5
  const normalizedLevel = Math.min(1, Math.max(0, (db - floorDb) / (ceilingDb - floorDb)))
  const smoothedLevel = Math.pow(normalizedLevel, 1.15)
  const smoothing = smoothedLevel > previousLevel
    ? (options.attack ?? 0.5)
    : (options.release ?? 0.12)
  return Math.min(1, Math.max(0, previousLevel + (smoothedLevel - previousLevel) * smoothing))
}
