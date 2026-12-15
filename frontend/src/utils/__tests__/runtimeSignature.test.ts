import { describe, expect, it } from 'vitest'
import { parseAuthenticodeStatus } from '../../../../shared/runtimeDownloadTrust'

describe('parseAuthenticodeStatus', () => {
  it('maps Authenticode statuses', () => {
    expect(parseAuthenticodeStatus('Valid\nCN=Example')).toBe('valid')
    expect(parseAuthenticodeStatus('NotSigned')).toBe('unsigned')
    expect(parseAuthenticodeStatus('HashMismatch')).toBe('invalid')
    expect(parseAuthenticodeStatus('')).toBe('unavailable')
  })
})
