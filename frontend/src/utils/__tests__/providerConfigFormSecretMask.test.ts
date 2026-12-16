import { describe, expect, it } from 'vitest'
import type { ASRProviderInfo } from '../../types/asr'
import { buildProviderConfigFromFormState, buildProviderFormState } from '../providerConfigForm'
import {
  MASKED_SECRET_VALUE,
  SAFE_STORAGE_PLACEHOLDER,
  maskSecretForDisplay,
  restoreSecretFromDisplay,
} from '../settingsSecretFields'

const provider = {
  id: 'deepgram',
  name: 'Test provider',
  description: 'test',
  type: 'cloud',
  supportsStreaming: true,
  capabilities: {
    audioInputMode: 'pcm16',
    transport: { type: 'realtime' },
  },
  requiredConfigKeys: ['apiKey'],
  supportedLanguages: ['en'],
  website: 'https://example.com',
  configFields: [
    { key: 'apiKey', label: 'API Key', type: 'password', required: true },
  ],
} as ASRProviderInfo

describe('provider settings secret masking', () => {
  it('masks stored placeholders in form state and restores them on save', () => {
    const form = buildProviderFormState(
      provider,
      { apiKey: SAFE_STORAGE_PLACEHOLDER },
      { apiKey: '', languageHints: ['zh'] },
    )
    expect(form.apiKey).toBe(MASKED_SECRET_VALUE)

    const config = buildProviderConfigFromFormState(provider, form, 'zh')
    expect(config.apiKey).toBe(SAFE_STORAGE_PLACEHOLDER)
  })

  it('keeps a newly typed key and exposes masking helpers', () => {
    const form = buildProviderFormState(
      provider,
      { apiKey: SAFE_STORAGE_PLACEHOLDER },
      { apiKey: '', languageHints: ['zh'] },
    )
    const config = buildProviderConfigFromFormState(provider, { ...form, apiKey: 'sk-new-key' }, 'zh')
    expect(config.apiKey).toBe('sk-new-key')
    expect(maskSecretForDisplay(SAFE_STORAGE_PLACEHOLDER)).toBe(MASKED_SECRET_VALUE)
    expect(restoreSecretFromDisplay(MASKED_SECRET_VALUE)).toBe(SAFE_STORAGE_PLACEHOLDER)
  })
})
