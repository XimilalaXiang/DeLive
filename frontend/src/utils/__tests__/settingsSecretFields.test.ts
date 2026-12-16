import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  OPEN_API_TOKEN_STORAGE_KEY,
  getSettingsSecretEntries,
  redactSettingsForStorage,
  setSafeStorageActive,
} from '../settingsSecretFields'
import { saveSettings } from '../settingsStorage'
import type { AppSettings } from '../../types'

const baseSettings = (): AppSettings => ({
  apiKey: 'legacy-key',
  languageHints: ['zh'],
  providerConfigs: {
    soniox: { apiKey: 'soniox-key' },
    volc: { appKey: 'volc-app', accessKey: 'volc-access' },
  },
  aiPostProcess: { apiKey: 'ai-key' },
  cloudBackup: {
    s3: { endpoint: '', region: '', bucket: '', prefix: '', accessKeyId: 'id', secretAccessKey: 's3-secret' },
    webdav: { url: '', username: 'u', password: 'webdav-pass', basePath: '' },
  },
  openApi: { enabled: true, token: 'dlv_open_api_token' },
})

afterEach(() => {
  setSafeStorageActive(false)
  delete (globalThis as { localStorage?: unknown }).localStorage
  delete (globalThis as { window?: unknown }).window
  vi.restoreAllMocks()
})

describe('settingsSecretFields', () => {
  it('redacts every credential field in a copy without mutating the input', () => {
    const settings = baseSettings()
    const redacted = redactSettingsForStorage(settings)

    expect(redacted.apiKey).toBe('{{SAFE_STORAGE}}')
    expect(redacted.providerConfigs?.soniox.apiKey).toBe('{{SAFE_STORAGE}}')
    expect((redacted.providerConfigs?.volc as Record<string, unknown>).appKey).toBe('{{SAFE_STORAGE}}')
    expect((redacted.providerConfigs?.volc as Record<string, unknown>).accessKey).toBe('{{SAFE_STORAGE}}')
    expect(redacted.aiPostProcess?.apiKey).toBe('{{SAFE_STORAGE}}')
    expect(redacted.cloudBackup?.s3?.secretAccessKey).toBe('{{SAFE_STORAGE}}')
    expect(redacted.cloudBackup?.webdav?.password).toBe('{{SAFE_STORAGE}}')
    expect(redacted.openApi?.token).toBe('{{SAFE_STORAGE}}')
    expect(settings.apiKey).toBe('legacy-key')
    expect(settings.openApi?.token).toBe('dlv_open_api_token')
  })

  it('lists every credential entry for safe-storage backup', () => {
    const keys = getSettingsSecretEntries(baseSettings()).map((entry) => entry.storageKey)
    expect(keys).toContain('provider_secret_legacy_apiKey')
    expect(keys).toContain('provider_secret_soniox')
    expect(keys).toContain('provider_secret_volc_appKey')
    expect(keys).toContain('provider_secret_ai_postprocess')
    expect(keys).toContain('provider_secret_cloud_backup_s3')
    expect(keys).toContain('provider_secret_cloud_backup_webdav')
    expect(keys).toContain(OPEN_API_TOKEN_STORAGE_KEY)
  })

  it('saveSettings never writes a resolved plaintext credential to localStorage', () => {
    const store = new Map<string, string>()
    ;(globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value) },
      removeItem: (key: string) => { store.delete(key) },
    }
    const safeStorageSet = vi.fn().mockResolvedValue(true)
    ;(globalThis as { window?: unknown }).window = { electronAPI: { safeStorageSet } }

    setSafeStorageActive(true)
    saveSettings(baseSettings())

    const persisted = JSON.parse(store.get('desktoplive_settings') ?? '{}') as AppSettings
    expect(persisted.apiKey).toBe('{{SAFE_STORAGE}}')
    expect(persisted.providerConfigs?.soniox.apiKey).toBe('{{SAFE_STORAGE}}')
    expect(persisted.openApi?.token).toBe('{{SAFE_STORAGE}}')
    expect(safeStorageSet).toHaveBeenCalledWith('provider_secret_legacy_apiKey', 'legacy-key')
    expect(safeStorageSet).toHaveBeenCalledWith(OPEN_API_TOKEN_STORAGE_KEY, 'dlv_open_api_token')
  })

  it('loadSettings keeps vault-managed legacy and Soniox keys as placeholders', async () => {
    const store = new Map<string, string>()
    ;(globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value) },
      removeItem: (key: string) => { store.delete(key) },
    }
    const safeValues: Record<string, string> = {
      provider_secret_legacy_apiKey: 'sk-legacy-plain',
      provider_secret_soniox: 'sk-soniox-secret',
    }
    const safeStorageGet = vi.fn(async (key: string) => safeValues[key] ?? null)
    const configureAiCredentialProxy = vi.fn(async () => true)
    ;(globalThis as { window?: unknown }).window = {
      electronAPI: {
        safeStorageAvailable: async () => true,
        safeStorageGet,
        safeStorageSet: async (key: string, value: string) => { safeValues[key] = value; return true },
        apiUpdateOpenApiConfig: () => {},
        configureAiCredentialProxy,
      },
    }
    store.set('desktoplive_settings', JSON.stringify({
      apiKey: '{{SAFE_STORAGE}}',
      currentVendor: 'soniox',
      providerConfigs: { soniox: { apiKey: '{{SAFE_STORAGE}}' } },
      languageHints: ['zh'],
    }))

    const { useSettingsStore } = await import('../../stores/settingsStore')
    useSettingsStore.getState().loadSettings()
    await vi.waitFor(() => expect(useSettingsStore.getState().settings.providerConfigs?.soniox.apiKey).toBe('{{SAFE_STORAGE}}'))
    expect(useSettingsStore.getState().settings.apiKey).toBe('{{SAFE_STORAGE}}')
    expect(safeStorageGet).not.toHaveBeenCalledWith('provider_secret_legacy_apiKey')
    expect(safeStorageGet).not.toHaveBeenCalledWith('provider_secret_soniox')
    expect(configureAiCredentialProxy).toHaveBeenCalled()

    useSettingsStore.getState().setCurrentVendor('groq')
    const persisted = JSON.parse(store.get('desktoplive_settings') ?? '{}') as AppSettings
    expect(persisted.apiKey).toBe('{{SAFE_STORAGE}}')
    expect(persisted.providerConfigs?.soniox.apiKey).toBe('{{SAFE_STORAGE}}')
  })

  it('loadSettings resolves the Open API token from safeStorage and syncs it to the main process', async () => {
    const store = new Map<string, string>()
    ;(globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value) },
      removeItem: (key: string) => { store.delete(key) },
    }
    const safeValues: Record<string, string> = {
      [OPEN_API_TOKEN_STORAGE_KEY]: 'dlv_resolved_token',
    }
    const apiUpdateOpenApiConfig = vi.fn()
    ;(globalThis as { window?: unknown }).window = {
      electronAPI: {
        safeStorageAvailable: async () => true,
        safeStorageGet: async (key: string) => safeValues[key] ?? null,
        safeStorageSet: async (key: string, value: string) => { safeValues[key] = value; return true },
        apiUpdateOpenApiConfig,
      },
    }
    store.set('desktoplive_settings', JSON.stringify({
      currentVendor: 'soniox',
      languageHints: ['zh'],
      openApi: { enabled: true, token: '{{SAFE_STORAGE}}' },
    }))

    const { useSettingsStore } = await import('../../stores/settingsStore')
    useSettingsStore.getState().loadSettings()
    await vi.waitFor(() => {
      expect(useSettingsStore.getState().settings.openApi?.token).toBe('dlv_resolved_token')
    })
    expect(apiUpdateOpenApiConfig).toHaveBeenLastCalledWith({
      enabled: true,
      token: 'dlv_resolved_token',
    })
  })
})
