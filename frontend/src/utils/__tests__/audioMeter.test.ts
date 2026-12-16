import { describe, expect, it } from 'vitest'
import { computeAudioLevel } from '../audioMeter'

describe('computeAudioLevel', () => {
  it('returns zero for silence', () => {
    expect(computeAudioLevel(new Uint8Array(256).fill(128))).toBe(0)
  })

  it('rises on loud input and decays when input becomes quiet', () => {
    const loud = new Uint8Array(256).fill(255)
    const first = computeAudioLevel(loud, 0)
    const second = computeAudioLevel(loud, first)
    expect(second).toBeGreaterThan(first)
    expect(computeAudioLevel(new Uint8Array(256).fill(128), second)).toBeLessThan(second)
  })
})
