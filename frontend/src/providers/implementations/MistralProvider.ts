/**
 * Mistral AI Realtime ASR Provider 实现
 *
 * 通过本地代理连接 Mistral Realtime Transcription API，
 * 代理负责 Authorization header 认证（浏览器 WebSocket 不支持自定义 Headers）。
 */

import { ProxyWebSocketProvider } from '../proxyWebSocketProvider'
import type {
  ASRProviderInfo,
  ProviderConfig,
  ASRVendor,
} from '../../types/asr'
import {
  MISTRAL_REALTIME_MODEL,
  MISTRAL_SUPPORTED_LANGUAGES,
} from '../../types/asr/vendors/mistral'


export class MistralProvider extends ProxyWebSocketProvider {
  readonly id: ASRVendor = 'mistral' as ASRVendor

  readonly info: ASRProviderInfo = {
    id: 'mistral' as ASRVendor,
    name: 'Mistral AI',
    description: 'Mistral Voxtral 实时语音转录，支持 13 种语言',
    type: 'cloud',
    supportsStreaming: true,
    capabilities: {
      audioInputMode: 'pcm16',
      audioProfile: {
        payloadFormat: 'pcm16',
        sampleRateHz: 16000,
        channels: 1,
        preferredChunkMs: 100,
      },
      transport: {
        type: 'realtime',
        captureRestartStrategy: 'reuse-session',
      },
      prompting: {
        supportsLanguageHints: true,
      },
      workloads: {
        liveCapture: {
          availability: 'implemented',
          executionMode: 'realtime-stream',
          inputSources: ['system-audio'],
          acceptedFileKinds: ['audio'],
        },
        fileTranscription: {
          availability: 'compatible',
          executionMode: 'single-request',
          inputSources: ['file'],
          acceptedFileKinds: ['audio', 'video'],
        },
      },
      supportsConfigTest: true,
    },
    requiredConfigKeys: ['apiKey'],
    supportedLanguages: [...MISTRAL_SUPPORTED_LANGUAGES],
    website: 'https://console.mistral.ai/api-keys',
    docsUrl: 'https://docs.mistral.ai/capabilities/audio/speech_to_text/realtime_transcription',
    configFields: [
      {
        key: 'apiKey',
        label: 'API Key',
        type: 'password',
        required: true,
        placeholder: '输入你的 Mistral API Key',
        description: '从 console.mistral.ai 获取 API Key',
      },
      {
        key: 'languageHints',
        label: '语言提示',
        type: 'text',
        required: false,
        placeholder: 'zh, en',
        description: '可选，支持: en, zh, hi, es, ar, fr, pt, ru, de, ja, ko, it, nl',
      },
    ],
  }

  async connect(config: ProviderConfig): Promise<void> {
    const apiKey = config.apiKey as string
    if (!apiKey) {
      this.emitError(this.createError('MISSING_API_KEY', '请提供 Mistral API Key'))
      return
    }

    await this.connectProxy({
      config,
      path: '/ws/mistral',
      params: new URLSearchParams({
        apiKey,
        model: MISTRAL_REALTIME_MODEL,
        language: (config.language as string) || '',
      }),
      secrets: { apiKey },
    })
  }
}
