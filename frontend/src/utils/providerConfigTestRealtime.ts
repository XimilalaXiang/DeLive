import type { ASRVendor } from '../types/asr'
import type { ProviderConfigTester } from './providerConfigTestShared'
import { getProxyWsUrl } from './proxyUrl'
import { connectProxyWebSocket } from './proxyAuth'
import { MISTRAL_REALTIME_MODEL } from '../types/asr/vendors/mistral'
import { DEEPGRAM_DEFAULT_MODEL } from '../types/asr/vendors/deepgram'
import { ASSEMBLYAI_DEFAULT_MODEL } from '../types/asr/vendors/assemblyai'
import { resolveElevenLabsRealtimeModel } from '../types/asr/vendors/elevenlabs'
import { GLADIA_DEFAULT_MODEL } from '../types/asr/vendors/gladia'
import { throwUserError } from './userErrors'

export const realtimeProviderConfigTesters: Partial<Record<ASRVendor, ProviderConfigTester>> = {
  soniox: async (config) => {
    const apiKey = typeof config.apiKey === 'string' ? config.apiKey.trim() : ''
    if (!apiKey) {
      throwUserError('enterApiKey')
    }

    const sonioxBaseUrl = await getProxyWsUrl('/ws/soniox')
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(sonioxBaseUrl)
      const timeout = setTimeout(() => {
        ws.close()
        reject(new Error('连接超时，请检查网络'))
      }, 10000)

      ws.onopen = () => {
        ws.send(JSON.stringify({
          api_key: apiKey,
          model: typeof config.model === 'string' && config.model.trim() ? config.model.trim() : 'stt-rt-v6',
          audio_format: 'auto',
          language_hints: Array.isArray(config.languageHints) && config.languageHints.length > 0
            ? config.languageHints
            : ['zh', 'en'],
        }))
      }

      ws.onmessage = (event) => {
        clearTimeout(timeout)
        try {
          const response = JSON.parse(event.data) as {
            error_code?: string
            error_message?: string
          }

          if (response.error_code) {
            ws.close()
            reject(new Error(response.error_message || `错误代码: ${response.error_code}`))
            return
          }

          ws.close()
          resolve()
        } catch {
          ws.close()
          reject(new Error('解析响应失败'))
        }
      }

      ws.onerror = () => {
        clearTimeout(timeout)
        reject(new Error('WebSocket 连接失败'))
      }

      ws.onclose = (event) => {
        clearTimeout(timeout)
        if (event.code !== 1000 && event.code !== 1005) {
          reject(new Error(`连接关闭: ${event.reason || '未知原因'}`))
        }
      }
    })
  },
  volc: async (config) => {
    const appKey = typeof config.appKey === 'string' ? config.appKey.trim() : ''
    const accessKey = typeof config.accessKey === 'string' ? config.accessKey.trim() : ''

    if (!appKey) {
      throwUserError('enterAppId')
    }
    if (!accessKey) {
      throwUserError('enterAccessToken')
    }

    const volcBaseUrl = await getProxyWsUrl('/ws/volc')
    await new Promise<void>((resolve, reject) => {
      const params = new URLSearchParams({
        appKey,
        accessKey,
        modelV2: 'true',
        bidiStreaming: 'true',
        enableDdc: 'true',
      })
      let ws: WebSocket | null = null
      let lastProxyErrorMessage = ''

      const timeout = setTimeout(() => {
        ws?.close()
        reject(new Error('连接超时，请检查网络或确保服务器已启动'))
      }, 15000)

      try {
        ws = connectProxyWebSocket(volcBaseUrl, params, { appKey, accessKey }, { inlineSecrets: true })
      } catch {
        clearTimeout(timeout)
        reject(new Error('无法连接到代理服务器，请确保服务器已启动 (npm run dev:server)'))
        return
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type?: string
            message?: string
          }

          if (msg.type === 'ready' || msg.type === 'final') {
            clearTimeout(timeout)
            ws?.send(JSON.stringify({ type: 'audio_end' }))
            setTimeout(() => {
              ws?.close(1000, 'test complete')
              resolve()
            }, 500)
            return
          }

          if (msg.type === 'error') {
            clearTimeout(timeout)
            lastProxyErrorMessage = msg.message || ''
            ws?.close()
            reject(new Error(lastProxyErrorMessage || '火山引擎连接失败'))
          }
        } catch {
          // ignore invalid payload
        }
      }

      ws.onerror = () => {
        clearTimeout(timeout)
        reject(new Error('无法连接到代理服务器，请确保后端服务已启动 (cd server && npm run dev)'))
      }

      ws.onclose = (event) => {
        clearTimeout(timeout)
        if (event.code === 4001) {
          reject(new Error('缺少 APP ID 或 Access Token'))
        } else if (event.code === 4002) {
          reject(new Error(lastProxyErrorMessage || '火山引擎连接失败，请检查网络、DNS、代理设置以及 APP ID / Access Token'))
        }
      }
    })
  },
  mistral: async (config) => {
    const apiKey = typeof config.apiKey === 'string' ? config.apiKey.trim() : ''

    if (!apiKey) {
      throwUserError('enterMistralApiKey')
    }

    const mistralBaseUrl = await getProxyWsUrl('/ws/mistral')
    await new Promise<void>((resolve, reject) => {
      const params = new URLSearchParams({
        apiKey,
        model: MISTRAL_REALTIME_MODEL,
        language: '',
      })
      let ws: WebSocket | null = null

      const timeout = setTimeout(() => {
        ws?.close()
        reject(new Error('连接超时，请检查网络或确保代理服务器已启动'))
      }, 15000)

      try {
        ws = connectProxyWebSocket(mistralBaseUrl, params, { apiKey }, { inlineSecrets: true })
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
            ws?.send(JSON.stringify({ type: 'audio_end' }))
            setTimeout(() => {
              ws?.close(1000, 'test complete')
              resolve()
            }, 500)
            return
          }

          if (msg.type === 'error') {
            clearTimeout(timeout)
            ws?.close()
            reject(new Error(msg.message || 'Mistral 连接失败'))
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
          reject(new Error('Mistral API 连接失败，请检查 API Key 是否正确'))
        }
      }
    })
  },
  deepgram: async (config) => {
    const apiKey = typeof config.apiKey === 'string' ? config.apiKey.trim() : ''

    if (!apiKey) {
      throwUserError('enterDeepgramApiKey')
    }

    const deepgramBaseUrl = await getProxyWsUrl('/ws/deepgram')
    await new Promise<void>((resolve, reject) => {
      const params = new URLSearchParams({
        apiKey,
        model: DEEPGRAM_DEFAULT_MODEL,
        language: '',
      })
      let ws: WebSocket | null = null

      const timeout = setTimeout(() => {
        ws?.close()
        reject(new Error('连接超时，请检查网络或确保代理服务器已启动'))
      }, 15000)

      try {
        ws = connectProxyWebSocket(deepgramBaseUrl, params, { apiKey }, { inlineSecrets: true })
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
            ws?.send(JSON.stringify({ type: 'audio_end' }))
            setTimeout(() => {
              ws?.close(1000, 'test complete')
              resolve()
            }, 500)
            return
          }

          if (msg.type === 'error') {
            clearTimeout(timeout)
            ws?.close()
            reject(new Error(msg.message || 'Deepgram 连接失败'))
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
          reject(new Error('Deepgram API 连接失败，请检查 API Key 是否正确'))
        }
      }
    })
  },
  assemblyai: async (config) => {
    const apiKey = typeof config.apiKey === 'string' ? config.apiKey.trim() : ''

    if (!apiKey) {
      throwUserError('enterAssemblyAiApiKey')
    }

    const assemblyaiBaseUrl = await getProxyWsUrl('/ws/assemblyai')
    await new Promise<void>((resolve, reject) => {
      const params = new URLSearchParams({
        apiKey,
        model: ASSEMBLYAI_DEFAULT_MODEL,
      })
      let ws: WebSocket | null = null

      const timeout = setTimeout(() => {
        ws?.close()
        reject(new Error('连接超时，请检查网络或确保代理服务器已启动'))
      }, 15000)

      try {
        ws = connectProxyWebSocket(assemblyaiBaseUrl, params, { apiKey }, { inlineSecrets: true })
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
            ws?.send(JSON.stringify({ type: 'terminate' }))
            setTimeout(() => {
              ws?.close(1000, 'test complete')
              resolve()
            }, 500)
            return
          }

          if (msg.type === 'error') {
            clearTimeout(timeout)
            ws?.close()
            reject(new Error(msg.message || 'AssemblyAI 连接失败'))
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
          reject(new Error('AssemblyAI API 连接失败，请检查 API Key 是否正确'))
        }
      }
    })
  },
  elevenlabs: async (config) => {
    const apiKey = typeof config.apiKey === 'string' ? config.apiKey.trim() : ''

    if (!apiKey) {
      throwUserError('enterElevenLabsApiKey')
    }

    const elevenlabsBaseUrl = await getProxyWsUrl('/ws/elevenlabs')
    await new Promise<void>((resolve, reject) => {
      const params = new URLSearchParams({
        apiKey,
        model: resolveElevenLabsRealtimeModel(config.model),
        language: '',
      })
      let ws: WebSocket | null = null

      const timeout = setTimeout(() => {
        ws?.close()
        reject(new Error('连接超时，请检查网络或确保代理服务器已启动'))
      }, 15000)

      try {
        ws = connectProxyWebSocket(elevenlabsBaseUrl, params, { apiKey }, { inlineSecrets: true })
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
            ws?.send(JSON.stringify({ type: 'audio_end' }))
            setTimeout(() => {
              ws?.close(1000, 'test complete')
              resolve()
            }, 500)
            return
          }

          if (msg.type === 'error') {
            clearTimeout(timeout)
            ws?.close()
            reject(new Error(msg.message || 'ElevenLabs 连接失败'))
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
          reject(new Error('ElevenLabs API 连接失败，请检查 API Key 是否正确'))
        }
      }
    })
  },
  gladia: async (config) => {
    const apiKey = typeof config.apiKey === 'string' ? config.apiKey.trim() : ''

    if (!apiKey) {
      throwUserError('enterGladiaApiKey')
    }

    const gladiaBaseUrl = await getProxyWsUrl('/ws/gladia')
    await new Promise<void>((resolve, reject) => {
      const params = new URLSearchParams({
        apiKey,
        model: GLADIA_DEFAULT_MODEL,
        language: '',
      })
      let ws: WebSocket | null = null

      const timeout = setTimeout(() => {
        ws?.close()
        reject(new Error('连接超时，请检查网络或确保代理服务器已启动'))
      }, 15000)

      try {
        ws = connectProxyWebSocket(gladiaBaseUrl, params, { apiKey }, { inlineSecrets: true })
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
            ws?.send(JSON.stringify({ type: 'audio_end' }))
            setTimeout(() => {
              ws?.close(1000, 'test complete')
              resolve()
            }, 500)
            return
          }

          if (msg.type === 'error') {
            clearTimeout(timeout)
            ws?.close()
            reject(new Error(msg.message || 'Gladia 连接失败'))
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
          reject(new Error('Gladia API 连接失败，请检查 API Key 是否正确'))
        } else if (event.code === 4003) {
          reject(new Error('Gladia Session 初始化失败，请检查 API Key'))
        }
      }
    })
  },
}
