import type { ASRVendor } from '../types/asr'
import type { ProviderConfigTester } from './providerConfigTestShared'
import { createSilentWavBlob } from './providerConfigTestShared'
import { createBundledRuntimeManager } from './localRuntimeManager'
import { SENSEVOICE_DEFAULT_BASE_URL, resolveSenseVoiceModel } from '../types/asr/vendors/sensevoice'
import { throwUserError, userErrorMessage } from './userErrors'
import { fetchWithTimeout } from './fetchWithTimeout'

export const localProviderConfigTesters: Partial<Record<ASRVendor, ProviderConfigTester>> = {
  sensevoice: async (config) => {
    const rawBaseUrl = typeof config.baseUrl === 'string' ? config.baseUrl.trim() : ''
    const baseUrl = (rawBaseUrl || SENSEVOICE_DEFAULT_BASE_URL).replace(/\/+$/, '')

    try {
      new URL(baseUrl)
    } catch {
      throwUserError('invalidServiceUrl')
    }

    const healthRes = await fetchWithTimeout(`${baseUrl}/health`, {
      signal: AbortSignal.timeout(5000),
    }).catch((err: Error) => {
      throwUserError('funasrConnectFailed', undefined, baseUrl, err instanceof Error ? err.message : String(err))
    })

    if (!healthRes.ok) {
      throwUserError('funasrHealthCheckFailed', undefined, healthRes.status)
    }

    const model = resolveSenseVoiceModel(config.model)

    const wavBlob = createSilentWavBlob()
    const formData = new FormData()
    formData.append('file', wavBlob, 'test.wav')
    formData.append('model', model)
    formData.append('response_format', 'json')

    const response = await fetchWithTimeout(`${baseUrl}/v1/audio/transcriptions`, {
      method: 'POST',
      body: formData,
    })

    if (!response.ok) {
      const details = await response.text().catch(() => '')
      throw new Error(details || userErrorMessage('funasrTranscriptionTestFailed', undefined, response.status))
    }
  },
  local_whisper_cpp: async (config) => {
    if (!window.electronAPI?.isElectron) {
      throwUserError('notElectronWhisperTest')
    }

    const manager = createBundledRuntimeManager('whisper_cpp')
    const before = await manager.getSnapshot(config)
    const shouldStopAfterTest = before.status !== 'running'

    try {
      const snapshot = await manager.start(config)
      if (snapshot.status !== 'running') {
        throw new Error(snapshot.message || userErrorMessage('whisperRuntimeStartFailed'))
      }

      const formData = new FormData()
      formData.append('file', createSilentWavBlob(), 'test.wav')
      formData.append('response_format', 'json')

      const response = await fetchWithTimeout(`${snapshot.baseUrl.replace(/\/+$/, '')}/inference`, {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const details = await response.text().catch(() => '')
        throw new Error(details || userErrorMessage('whisperInferenceError', undefined, response.status))
      }
    } finally {
      if (shouldStopAfterTest) {
        await manager.stop(config).catch(() => undefined)
      }
    }
  },
}
