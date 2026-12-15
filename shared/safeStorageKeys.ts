const SAFE_STORAGE_KEY_PATTERN = /^provider_secret_[A-Za-z0-9_-]+$/

export function isAllowedSafeStorageKey(key: string): boolean {
  return SAFE_STORAGE_KEY_PATTERN.test(key)
}
