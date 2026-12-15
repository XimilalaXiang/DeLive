import { describe, expect, it } from 'vitest'
import { validateIpcArgs } from '../../../../shared/ipcArgumentValidation'

describe('validateIpcArgs', () => {
  it('accepts valid privileged channel arguments', () => {
    expect(() => validateIpcArgs('local-runtime-download-binary', ['whisper_cpp', 'https://x', 'sha256:abc'])).not.toThrow()
    expect(() => validateIpcArgs('caption-update-text', ['a', 'b', true, '', ''])).not.toThrow()
    expect(() => validateIpcArgs('set-auto-launch', [true])).not.toThrow()
  })

  it('rejects wrong types', () => {
    expect(() => validateIpcArgs('safe-storage-set', [42, 'v'])).toThrow(/string/)
    expect(() => validateIpcArgs('set-auto-launch', ['true'])).toThrow(/boolean/)
    expect(() => validateIpcArgs('caption-update-text', ['a', 'b', 'yes'])).toThrow(/boolean/)
  })
})
