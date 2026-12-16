import { describe, expect, it } from 'vitest'
import {
  AI_SECRET_STORAGE_KEY,
  isVaultManagedSafeStorageKey,
  resolveCredentialSecretKey,
} from '../../../../shared/credentialHeaderPolicy'

describe('credential header policy', () => {
  const baseUrl = 'https://api.example.com/v1'

  it('allows only requests under the configured AI base URL', () => {
    expect(resolveCredentialSecretKey('https://api.example.com/v1/models', baseUrl)).toBe(AI_SECRET_STORAGE_KEY)
    expect(resolveCredentialSecretKey('https://api.example.com/v1/chat/completions', baseUrl)).toBe(AI_SECRET_STORAGE_KEY)
  })

  it('maps known ASR provider hosts to their vault keys', () => {
    expect(resolveCredentialSecretKey('https://api.deepgram.com/v1/listen', baseUrl)).toBe('provider_secret_deepgram')
    expect(resolveCredentialSecretKey('https://api.groq.com/openai/v1/audio/transcriptions', baseUrl)).toBe('provider_secret_groq')
    expect(resolveCredentialSecretKey('https://api.cloudflare.com/client/v4/accounts/abc', baseUrl)).toBe('provider_secret_cloudflare_apiToken')
    expect(resolveCredentialSecretKey('https://api.soniox.com/v1/files', baseUrl)).toBe('provider_secret_soniox')
  })

  it('hides vault-managed secrets from renderer safeStorageGet', () => {
    expect(isVaultManagedSafeStorageKey('provider_secret_soniox')).toBe(true)
    expect(isVaultManagedSafeStorageKey('provider_secret_legacy_apiKey')).toBe(true)
    expect(isVaultManagedSafeStorageKey('provider_secret_ai_postprocess')).toBe(true)
    expect(isVaultManagedSafeStorageKey('provider_secret_cloudflare_apiToken')).toBe(true)
    expect(isVaultManagedSafeStorageKey('provider_secret_volc_appKey')).toBe(true)
    expect(isVaultManagedSafeStorageKey('provider_secret_open_api_token')).toBe(false)
    expect(isVaultManagedSafeStorageKey('provider_secret_cloud_backup_s3')).toBe(true)
    expect(isVaultManagedSafeStorageKey('provider_secret_cloud_backup_webdav')).toBe(true)
  })

  it('selects per-header secrets for Volc file requests', () => {
    expect(resolveCredentialSecretKey('https://openspeech.bytedance.com/api/v3/auc/bigmodel/recognize/flash', '', 'X-Api-App-Key')).toBe('provider_secret_volc_appKey')
    expect(resolveCredentialSecretKey('https://openspeech.bytedance.com/api/v3/auc/bigmodel/recognize/flash', '', 'X-Api-Access-Key')).toBe('provider_secret_volc_accessKey')
    expect(resolveCredentialSecretKey('https://openspeech.bytedance.com/api/v3/auc/bigmodel/recognize/flash', '', 'X-Api-Request-Id')).toBeNull()
  })

  it('rejects other origins and paths outside the configured base path', () => {
    expect(resolveCredentialSecretKey('https://evil.example.com/v1/models', baseUrl)).toBeNull()
    expect(resolveCredentialSecretKey('https://api.example.com/v2/models', baseUrl)).toBeNull()
    expect(resolveCredentialSecretKey('not-a-url', baseUrl)).toBeNull()
    expect(resolveCredentialSecretKey('https://api.example.com/v1/models', '')).toBeNull()
  })
})
