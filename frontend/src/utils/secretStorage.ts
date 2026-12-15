import type { AppSettings } from '../types'
import { getSettings, saveSettings } from './settingsStorage'
import {
  OPEN_API_TOKEN_STORAGE_KEY,
  SAFE_STORAGE_PLACEHOLDER,
  providerSecretStorageKey,
  setSafeStorageActive,
} from './settingsSecretFields'

export { SAFE_STORAGE_PLACEHOLDER } from './settingsSecretFields'

function safeStorageKeyFor(path: string): string {
  return `provider_secret_${path}`
}

export async function migrateApiKeysToSafeStorage(): Promise<void> {
  if (!window.electronAPI?.safeStorageAvailable) return
  const available = await window.electronAPI.safeStorageAvailable()
  if (!available) return
  setSafeStorageActive(true)

  const settings = getSettings()
  let changed = false

  if (settings.apiKey && settings.apiKey !== SAFE_STORAGE_PLACEHOLDER) {
    const stored = await window.electronAPI.safeStorageSet(
      safeStorageKeyFor('legacy_apiKey'),
      settings.apiKey,
    )
    if (stored) {
      settings.apiKey = SAFE_STORAGE_PLACEHOLDER
      changed = true
    }
  }

  if (settings.providerConfigs) {
    for (const [vendorId, config] of Object.entries(settings.providerConfigs)) {
      for (const field of ['apiKey', 'appKey', 'accessKey', 'apiToken'] as const) {
        const value = (config as Record<string, unknown>)[field]
        if (typeof value !== 'string' || !value || value === SAFE_STORAGE_PLACEHOLDER) continue
        const stored = await window.electronAPI.safeStorageSet(
          providerSecretStorageKey(vendorId, field),
          value,
        )
        if (stored) {
          ;(config as Record<string, unknown>)[field] = SAFE_STORAGE_PLACEHOLDER
          changed = true
        }
      }
    }
  }

  if (
    settings.aiPostProcess?.apiKey
    && typeof settings.aiPostProcess.apiKey === 'string'
    && settings.aiPostProcess.apiKey !== SAFE_STORAGE_PLACEHOLDER
  ) {
    const stored = await window.electronAPI.safeStorageSet(
      safeStorageKeyFor('ai_postprocess'),
      settings.aiPostProcess.apiKey,
    )
    if (stored) {
      settings.aiPostProcess = {
        ...settings.aiPostProcess,
        apiKey: SAFE_STORAGE_PLACEHOLDER,
      }
      changed = true
    }
  }

  if (
    settings.cloudBackup?.s3?.secretAccessKey
    && typeof settings.cloudBackup.s3.secretAccessKey === 'string'
    && settings.cloudBackup.s3.secretAccessKey !== SAFE_STORAGE_PLACEHOLDER
  ) {
    const stored = await window.electronAPI.safeStorageSet(
      safeStorageKeyFor('cloud_backup_s3'),
      settings.cloudBackup.s3.secretAccessKey,
    )
    if (stored) {
      settings.cloudBackup = {
        ...settings.cloudBackup,
        s3: { ...settings.cloudBackup.s3, secretAccessKey: SAFE_STORAGE_PLACEHOLDER },
      }
      changed = true
    }
  }

  if (
    settings.cloudBackup?.webdav?.password
    && typeof settings.cloudBackup.webdav.password === 'string'
    && settings.cloudBackup.webdav.password !== SAFE_STORAGE_PLACEHOLDER
  ) {
    const stored = await window.electronAPI.safeStorageSet(
      safeStorageKeyFor('cloud_backup_webdav'),
      settings.cloudBackup.webdav.password,
    )
    if (stored) {
      settings.cloudBackup = {
        ...settings.cloudBackup,
        webdav: { ...settings.cloudBackup.webdav, password: SAFE_STORAGE_PLACEHOLDER },
      }
      changed = true
    }
  }

  if (
    settings.openApi?.token
    && typeof settings.openApi.token === 'string'
    && settings.openApi.token !== SAFE_STORAGE_PLACEHOLDER
  ) {
    const stored = await window.electronAPI.safeStorageSet(
      OPEN_API_TOKEN_STORAGE_KEY,
      settings.openApi.token,
    )
    if (stored) {
      settings.openApi = {
        ...settings.openApi,
        token: SAFE_STORAGE_PLACEHOLDER,
      }
      changed = true
    }
  }

  if (changed) {
    saveSettings(settings)
  }
}

export async function resolveApiKeysFromSafeStorage(
  settings: AppSettings,
): Promise<AppSettings> {
  if (!window.electronAPI?.safeStorageGet) return settings

  const resolved = { ...settings }

  if (resolved.apiKey === SAFE_STORAGE_PLACEHOLDER) {
    const value = await window.electronAPI.safeStorageGet(safeStorageKeyFor('legacy_apiKey'))
    if (value) {
      resolved.apiKey = value
    }
  }

  if (resolved.providerConfigs) {
    resolved.providerConfigs = { ...resolved.providerConfigs }
    for (const [vendorId, config] of Object.entries(resolved.providerConfigs)) {
      for (const field of ['apiKey', 'appKey', 'accessKey', 'apiToken'] as const) {
        if ((config as Record<string, unknown>)[field] !== SAFE_STORAGE_PLACEHOLDER) continue
        const value = await window.electronAPI.safeStorageGet(providerSecretStorageKey(vendorId, field))
        if (value) {
          resolved.providerConfigs[vendorId] = { ...config, [field]: value }
        }
      }
    }
  }

  if (resolved.aiPostProcess?.apiKey === SAFE_STORAGE_PLACEHOLDER) {
    const value = await window.electronAPI.safeStorageGet(safeStorageKeyFor('ai_postprocess'))
    if (value) {
      resolved.aiPostProcess = {
        ...resolved.aiPostProcess,
        apiKey: value,
      }
    }
  }

  if (resolved.cloudBackup?.s3?.secretAccessKey === SAFE_STORAGE_PLACEHOLDER) {
    const value = await window.electronAPI.safeStorageGet(safeStorageKeyFor('cloud_backup_s3'))
    if (value) {
      resolved.cloudBackup = {
        ...resolved.cloudBackup,
        s3: { ...resolved.cloudBackup.s3, secretAccessKey: value },
      }
    }
  }

  if (resolved.cloudBackup?.webdav?.password === SAFE_STORAGE_PLACEHOLDER) {
    const value = await window.electronAPI.safeStorageGet(safeStorageKeyFor('cloud_backup_webdav'))
    if (value) {
      resolved.cloudBackup = {
        ...resolved.cloudBackup,
        webdav: { ...resolved.cloudBackup.webdav, password: value },
      }
    }
  }

  if (resolved.openApi?.token === SAFE_STORAGE_PLACEHOLDER) {
    const value = await window.electronAPI.safeStorageGet(OPEN_API_TOKEN_STORAGE_KEY)
    if (value) {
      resolved.openApi = {
        ...resolved.openApi,
        token: value,
      }
    }
  }

  return resolved
}

export async function encryptApiKeyForStorage(
  vendorId: string,
  apiKey: string,
): Promise<string> {
  if (!apiKey || apiKey === SAFE_STORAGE_PLACEHOLDER) return apiKey
  if (!window.electronAPI?.safeStorageSet) return apiKey

  const available = await window.electronAPI.safeStorageAvailable()
  if (!available) return apiKey

  const stored = await window.electronAPI.safeStorageSet(
    safeStorageKeyFor(vendorId),
    apiKey,
  )
  return stored ? SAFE_STORAGE_PLACEHOLDER : apiKey
}
