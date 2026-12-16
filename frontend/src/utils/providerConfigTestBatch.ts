import type { ASRVendor } from '../types/asr'
import type { ProviderConfigTester } from './providerConfigTestShared'
import { createSilentWavBlob } from './providerConfigTestShared'
import { getProxyWsUrl } from './proxyUrl'
import { connectProxyWebSocket } from './proxyAuth'
import { GROQ_DEFAULT_BASE_URL, GROQ_DEFAULT_MODEL } from '../types/asr/vendors/groq'
import { SILICONFLOW_DEFAULT_MODEL } from '../types/asr/vendors/siliconflow'
import { CLOUDFLARE_DEFAULT_MODEL } from '../types/asr/vendors/cloudflare'
import { transcribeSiliconFlowAudio } from './siliconflow'
import { throwUserError, userErrorMessage } from './userErrors'
import { fetchWithTimeout } from './fetchWithTimeout'

export const batchProviderConfigTesters: Partial<Record<ASRVendor, ProviderConfigTester>> = {
  cloudflare: async (config) => {
    const apiToken = typeof config.apiToken === 'string' ? config.apiToken.trim() : ''
    const accountId = typeof config.accountId === 'string' ? config.accountId.trim() : ''
    const model = typeof config.model === 'string' && config.model.trim()
      ? config.model.trim()
      : CLOUDFLARE_DEFAULT_MODEL

    if (!apiToken) {
      throwUserError('enterCloudflareApiToken')
    }
    if (!accountId) {
      throwUserError('enterCloudflareAccountId')
    }

    const wavBlob = createSilentWavBlob()
    const arrayBuffer = await wavBlob.arrayBuffer()
    const base64 = btoa(
      new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), ''),
    )

    const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`
    const response = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ audio: base64 }),
    })

    if (!response.ok) {
      const details = await response.text().catch(() => '')
      if (response.status === 401 || response.status === 403) {
        throwUserError('cloudflareTokenInvalid')
      }
      if (response.status === 404) {
        throwUserError('cloudflareAccountInvalid')
      }
      throw new Error(details || userErrorMessage('cloudflareApiError', undefined, response.status))
    }

    const result = await response.json() as { success?: boolean; errors?: unknown[] }
    if (!result.success) {
      throwUserError('cloudflareApiFailedStatus')
    }
  },
  local_openai: async (config) => {
    const rawBaseUrl = typeof config.baseUrl === 'string' ? config.baseUrl.trim() : ''
    const model = typeof config.model === 'string' ? config.model.trim() : ''

    if (!rawBaseUrl) {
      throwUserError('enterBaseUrl')
    }
    if (!model) {
      throwUserError('enterModelName')
    }

    let url: URL
    try {
      url = new URL(rawBaseUrl.replace(/\/+$/, ''))
    } catch {
      throwUserError('invalidBaseUrl')
    }

    const headers: HeadersInit = {}
    const apiKey = typeof config.apiKey === 'string' ? config.apiKey.trim() : ''
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`
    }

    const response = await fetchWithTimeout(`${url.toString().replace(/\/+$/, '')}/v1/models`, {
      method: 'GET',
      headers,
    })

    if (!response.ok) {
      const details = await response.text().catch(() => '')
      throw new Error(details || userErrorMessage('serviceReturnedError', undefined, response.status))
    }
  },
  groq: async (config) => {
    const apiKey = typeof config.apiKey === 'string' ? config.apiKey.trim() : ''
    const model = typeof config.model === 'string' && config.model.trim()
      ? config.model.trim()
      : GROQ_DEFAULT_MODEL

    if (!apiKey) {
      throwUserError('enterGroqApiKey')
    }

    const formData = new FormData()
    formData.append('file', createSilentWavBlob(), 'test.wav')
    formData.append('model', model)

    const response = await fetchWithTimeout(`${GROQ_DEFAULT_BASE_URL}/audio/transcriptions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: formData,
    })

    if (!response.ok) {
      const details = await response.text().catch(() => '')
      throw new Error(details || userErrorMessage('groqServiceError', undefined, response.status))
    }
  },
  siliconflow: async (config) => {
    const apiKey = typeof config.apiKey === 'string' ? config.apiKey.trim() : ''
    const model = typeof config.model === 'string' && config.model.trim()
      ? config.model.trim()
      : SILICONFLOW_DEFAULT_MODEL

    if (!apiKey) {
      throwUserError('enterSiliconflowApiKey')
    }

    const language = Array.isArray(config.languageHints)
      ? config.languageHints.find((item) => typeof item === 'string' && item.trim().length > 0)?.trim()
      : undefined

    await transcribeSiliconFlowAudio({
      apiKey,
      model,
      wavBlob: createSilentWavBlob(),
      language,
    })
  },
  sixtydb: async (config) => {
    const apiKey = typeof config.apiKey === 'string' ? config.apiKey.trim() : ''

    if (!apiKey) {
      throwUserError('enterSixtydbApiKey')
    }

    const sixtydbBaseUrl = await getProxyWsUrl('/ws/sixtydb')
    await new Promise<void>((resolve, reject) => {
      const params = new URLSearchParams({
        apiKey,
        language: '',
      })
      const hints = config.languageHints
      if (Array.isArray(hints) && hints.length > 0) {
        const hintsStr = hints.map((item) => String(item).trim()).filter(Boolean).join(',')
        if (hintsStr) {
          params.set('languageHints', hintsStr)
        }
      }
      let ws: WebSocket | null = null

      const timeout = setTimeout(() => {
        ws?.close()
        reject(new Error('连接超时，请检查网络或确保代理服务器已启动'))
      }, 15000)

      try {
        ws = connectProxyWebSocket(sixtydbBaseUrl, params, { apiKey }, { inlineSecrets: true })
      } catch {
        clearTimeout(timeout)
        reject(new Error('无法连接到代理服务器，请确保服务器已启动'))
        return
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type?: string
            message?: string
          }

          if (msg.type === 'ready') {
            clearTimeout(timeout)
            ws?.send(JSON.stringify({ type: 'stop' }))
            setTimeout(() => {
              ws?.close(1000, 'test complete')
              resolve()
            }, 500)
            return
          }

          if (msg.type === 'error') {
            clearTimeout(timeout)
            ws?.close()
            reject(new Error(msg.message || '60db 连接失败'))
          }
        } catch {
          // ignore invalid payload
        }
      }

      ws.onerror = () => {
        clearTimeout(timeout)
        reject(new Error('无法连接到代理服务器，请确保后端服务已启动'))
      }

      ws.onclose = (event) => {
        clearTimeout(timeout)
        if (event.code === 4001) {
          reject(new Error('缺少 API Key'))
        } else if (event.code === 4002) {
          reject(new Error('60db API 连接失败，请检查 API Key 是否正确'))
        }
      }
    })
  },
}
