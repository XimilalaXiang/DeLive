import { describe, expect, it } from 'vitest'
import { isAllowedRuntimeDownloadUrl, normalizeSha256Hex } from '../../../../shared/runtimeDownloadTrust'

describe('isAllowedRuntimeDownloadUrl', () => {
  it('allows official whisper.cpp release URLs and redirect hosts', () => {
    expect(isAllowedRuntimeDownloadUrl('https://github.com/ggml-org/whisper.cpp/releases/download/v1.8.0/whisper-bin-x64.zip')).toBe(true)
    expect(isAllowedRuntimeDownloadUrl('https://release-assets.githubusercontent.com/abc/file.zip')).toBe(true)
  })

  it('rejects arbitrary hosts, http and unrelated github repos', () => {
    expect(isAllowedRuntimeDownloadUrl('https://evil.example.com/whisper.zip')).toBe(false)
    expect(isAllowedRuntimeDownloadUrl('http://github.com/ggml-org/whisper.cpp/releases/download/x/a.zip')).toBe(false)
    expect(isAllowedRuntimeDownloadUrl('https://github.com/attacker/other/releases/download/x/a.zip')).toBe(false)
  })

  it('normalizes sha256 digests and rejects malformed ones', () => {
    const digest = 'A'.repeat(64)
    expect(normalizeSha256Hex(`sha256:${digest}`)).toBe('a'.repeat(64))
    expect(normalizeSha256Hex(digest)).toBe('a'.repeat(64))
    expect(normalizeSha256Hex('sha256:not-a-hash')).toBeNull()
    expect(normalizeSha256Hex('')).toBeNull()
  })
})
