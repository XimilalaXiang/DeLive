/**
 * ElevenLabs Scribe v2 Realtime ASR Provider 实现
 *
 * 通过本地代理连接 ElevenLabs Realtime STT API，
 * 代理负责 xi-api-key header 认证（浏览器 WebSocket 不支持自定义 Headers）。
 */

import { ProxyWebSocketProvider } from '../proxyWebSocketProvider'
import type {
  ASRProviderInfo,
  ProviderConfig,
  ASRVendor,
} from '../../types/asr'
import {
  ELEVENLABS_DEFAULT_MODEL,
  ELEVENLABS_REALTIME_MODELS,
  ELEVENLABS_SUPPORTED_LANGUAGES,
  resolveElevenLabsRealtimeModel,
} from '../../types/asr/vendors/elevenlabs'


export class ElevenLabsProvider extends ProxyWebSocketProvider {
  readonly id: ASRVendor = 'elevenlabs' as ASRVendor

  readonly info: ASRProviderInfo = {
    id: 'elevenlabs' as ASRVendor,
    name: 'ElevenLabs',
    description: 'ElevenLabs Scribe v2 Realtime 实时语音转录，支持 90+ 种语言（含中文），150ms 超低延迟',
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
    supportedLanguages: [...ELEVENLABS_SUPPORTED_LANGUAGES],
    website: 'https://elevenlabs.io/app/speech-to-text',
    docsUrl: 'https://elevenlabs.io/docs/overview/capabilities/speech-to-text',
    configFields: [
      {
        key: 'apiKey',
        label: 'API Key',
        type: 'password',
        required: true,
        placeholder: '输入你的 ElevenLabs API Key',
        description: '从 elevenlabs.io/app/settings/api-keys 获取 API Key',
      },
      {
        key: 'model',
        label: '模型',
        type: 'select',
        required: false,
        defaultValue: ELEVENLABS_DEFAULT_MODEL,
        options: ELEVENLABS_REALTIME_MODELS.map((item) => ({ value: item.value, label: item.label })),
        description: 'ElevenLabs Scribe v2 实时转录模型（Standard / Turbo / Lite）。',
      },
      {
        key: 'languageHints',
        label: '语言提示 (Language Hints)',
        type: 'text',
        required: false,
        placeholder: 'zh, en',
        description: '用逗号分隔的语言代码。例如: zh, en, ja, ko',
      },
    ],
  }

  async connect(config: ProviderConfig): Promise<void> {
    const apiKey = config.apiKey as string
    if (!apiKey) {
      this.emitError(this.createError('MISSING_API_KEY', '请提供 ElevenLabs API Key'))
      return
    }

    await this.connectProxy({
      config,
      path: '/ws/elevenlabs',
      params: new URLSearchParams({
        apiKey,
        model: resolveElevenLabsRealtimeModel(config.model),
        language: (config.language as string) || '',
      }),
      secrets: { apiKey },
    })
  }
}
