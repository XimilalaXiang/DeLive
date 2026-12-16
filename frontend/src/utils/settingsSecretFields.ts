import type { AppSettings } from '../types'

export const SAFE_STORAGE_PLACEHOLDER = '{{SAFE_STORAGE}}'
export const MASKED_SECRET_VALUE = '••••••••'

export function maskSecretForDisplay(value: unknown): string {
  if (value === SAFE_STORAGE_PLACEHOLDER) return MASKED_SECRET_VALUE
  return typeof value === 'string' ? value : ''
}

export function restoreSecretFromDisplay(value: string): string {
  return value === MASKED_SECRET_VALUE ? SAFE_STORAGE_PLACEHOLDER : value
}
export const OPEN_API_TOKEN_STORAGE_KEY = 'provider_secret_open_api_token'

const PROVIDER_SECRET_FIELDS = ['apiKey', 'appKey', 'accessKey', 'apiToken'] as const

let safeStorageActive = false

export function setSafeStorageActive(active: boolean): void {
  safeStorageActive = active
}

export function isSafeStorageActive(): boolean {
  return safeStorageActive
}

export interface SettingsSecretEntry {
  storageKey: string
  value: string
}

export function providerSecretStorageKey(vendorId: string, field: string): string {
  return field === 'apiKey'
    ? `provider_secret_${vendorId}`
    : `provider_secret_${vendorId}_${field}`
}

function isStorableSecret(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value !== SAFE_STORAGE_PLACEHOLDER
}

/**
 * List every credential currently held in memory. Used to back the value up
 * to safeStorage before a redacted settings snapshot is persisted.
 */
export function getSettingsSecretEntries(settings: AppSettings): SettingsSecretEntry[] {
  const entries: SettingsSecretEntry[] = []

  if (isStorableSecret(settings.apiKey)) {
    entries.push({ storageKey: 'provider_secret_legacy_apiKey', value: settings.apiKey })
  }

  if (settings.providerConfigs) {
    for (const [vendorId, config] of Object.entries(settings.providerConfigs)) {
      for (const field of PROVIDER_SECRET_FIELDS) {
        const value = (config as Record<string, unknown>)[field]
        if (isStorableSecret(value)) {
          entries.push({ storageKey: providerSecretStorageKey(vendorId, field), value })
        }
      }
    }
  }

  if (isStorableSecret(settings.aiPostProcess?.apiKey)) {
    entries.push({ storageKey: 'provider_secret_ai_postprocess', value: settings.aiPostProcess.apiKey })
  }
  if (isStorableSecret(settings.cloudBackup?.s3?.secretAccessKey)) {
    entries.push({ storageKey: 'provider_secret_cloud_backup_s3', value: settings.cloudBackup.s3.secretAccessKey })
  }
  if (isStorableSecret(settings.cloudBackup?.webdav?.password)) {
    entries.push({ storageKey: 'provider_secret_cloud_backup_webdav', value: settings.cloudBackup.webdav.password })
  }
  if (isStorableSecret(settings.openApi?.token)) {
    entries.push({ storageKey: OPEN_API_TOKEN_STORAGE_KEY, value: settings.openApi.token })
  }

  return entries
}

/**
 * Return a deep copy of settings with every credential field replaced by the
 * safeStorage placeholder. Call this at the persistence boundary: the
 * in-memory store legitimately holds the resolved plaintext, but localStorage
 * and IndexedDB must only ever see the placeholder.
 */
export function redactSettingsForStorage(settings: AppSettings): AppSettings {
  const copy = JSON.parse(JSON.stringify(settings)) as AppSettings

  if (isStorableSecret(copy.apiKey)) {
    copy.apiKey = SAFE_STORAGE_PLACEHOLDER
  }

  if (copy.providerConfigs) {
    for (const config of Object.values(copy.providerConfigs)) {
      for (const field of PROVIDER_SECRET_FIELDS) {
        const record = config as Record<string, unknown>
        if (isStorableSecret(record[field])) {
          record[field] = SAFE_STORAGE_PLACEHOLDER
        }
      }
    }
  }

  if (copy.aiPostProcess && isStorableSecret(copy.aiPostProcess.apiKey)) {
    copy.aiPostProcess.apiKey = SAFE_STORAGE_PLACEHOLDER
  }
  if (copy.cloudBackup?.s3 && isStorableSecret(copy.cloudBackup.s3.secretAccessKey)) {
    copy.cloudBackup.s3.secretAccessKey = SAFE_STORAGE_PLACEHOLDER
  }
  if (copy.cloudBackup?.webdav && isStorableSecret(copy.cloudBackup.webdav.password)) {
    copy.cloudBackup.webdav.password = SAFE_STORAGE_PLACEHOLDER
  }
  if (copy.openApi && isStorableSecret(copy.openApi.token)) {
    copy.openApi.token = SAFE_STORAGE_PLACEHOLDER
  }

  return copy
}
