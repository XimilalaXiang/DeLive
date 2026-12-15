import { describe, expect, it } from 'vitest'
import { isAllowedSafeStorageKey } from '../../../../shared/safeStorageKeys'

describe('isAllowedSafeStorageKey', () => {
  it('only allows provider secret keys', () => {
    expect(isAllowedSafeStorageKey('provider_secret_soniox')).toBe(true)
    expect(isAllowedSafeStorageKey('provider_secret_open_api_token')).toBe(true)
    expect(isAllowedSafeStorageKey('../secrets')).toBe(false)
    expect(isAllowedSafeStorageKey('arbitrary_key')).toBe(false)
  })
})
