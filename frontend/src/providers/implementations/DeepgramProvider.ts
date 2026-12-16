/**
 * Deepgram Streaming ASR Provider 实现
 *
 * 通过本地代理连接 Deepgram Streaming API，
 * 代理负责 Authorization header 认证（浏览器 WebSocket 不支持自定义 Headers）。
 */

import { ProxyWebSocketProvider } from '../proxyWebSocketProvider'
import type {
  ASRProviderInfo,
  ProviderConfig,
  ASRVendor,
} from '../../types/asr'
import {
  DEEPGRAM_DEFAULT_MODEL,
  DEEPGRAM_SUPPORTED_LANGUAGES,
} from '../../types/asr/vendors/deepgram'


export class DeepgramProvider extends ProxyWebSocketProvider {
  readonly id: ASRVendor = 'deepgram' as ASRVendor

  readonly info: ASRProviderInfo = {
    id: 'deepgram' as ASRVendor,
    name: 'Deepgram',
    description: 'Deepgram Nova-3 实时语音转录，支持 45+ 种语言（含中文普通话/粤语）',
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
    supportedLanguages: [...DEEPGRAM_SUPPORTED_LANGUAGES],
    website: 'https://console.deepgram.com/',
    docsUrl: 'https://developers.deepgram.com/docs/live-streaming-audio',
    configFields: [
      {
        key: 'apiKey',
        label: 'API Key',
        type: 'password',
        required: true,
        placeholder: '输入你的 Deepgram API Key',
        description: '从 console.deepgram.com 获取 API Key',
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
      this.emitError(this.createError('MISSING_API_KEY', '请提供 Deepgram API Key'))
      return
    }

    await this.connectProxy({
      config,
      path: '/ws/deepgram',
      params: new URLSearchParams({
        apiKey,
        model: DEEPGRAM_DEFAULT_MODEL,
        language: (config.language as string) || '',
      }),
      secrets: { apiKey },
    })
  }
}
