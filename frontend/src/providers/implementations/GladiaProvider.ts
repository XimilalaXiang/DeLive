/**
 * Gladia Streaming ASR Provider 实现
 *
 * 通过本地代理连接 Gladia Live Streaming API，
 * 代理负责 HTTP POST session 初始化 + x-gladia-key header 认证。
 */

import { ProxyWebSocketProvider } from '../proxyWebSocketProvider'
import type {
  ASRProviderInfo,
  ProviderConfig,
  ASRVendor,
} from '../../types/asr'
import {
  GLADIA_DEFAULT_FILE_MODEL,
  GLADIA_DEFAULT_MODEL,
  GLADIA_FILE_MODELS,
  GLADIA_SUPPORTED_LANGUAGES,
} from '../../types/asr/vendors/gladia'


export class GladiaProvider extends ProxyWebSocketProvider {
  readonly id: ASRVendor = 'gladia' as ASRVendor

  readonly info: ASRProviderInfo = {
    id: 'gladia' as ASRVendor,
    name: 'Gladia',
    description: 'Gladia Solaria-1 实时语音转录，支持 100+ 种语言，<300ms 延迟',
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
          executionMode: 'native-job',
          inputSources: ['file'],
          acceptedFileKinds: ['audio', 'video'],
        },
      },
      supportsConfigTest: true,
    },
    requiredConfigKeys: ['apiKey'],
    supportedLanguages: [...GLADIA_SUPPORTED_LANGUAGES],
    website: 'https://app.gladia.io/',
    docsUrl: 'https://docs.gladia.io/chapters/introduction',
    configFields: [
      {
        key: 'apiKey',
        label: 'API Key',
        type: 'password',
        required: true,
        placeholder: '输入你的 Gladia API Key',
        description: '从 app.gladia.io 获取 API Key',
      },
      {
        key: 'fileModel',
        label: '文件转录模型',
        type: 'select',
        required: false,
        defaultValue: GLADIA_DEFAULT_FILE_MODEL,
        options: GLADIA_FILE_MODELS.map((item) => ({ value: item.value, label: item.label })),
        description: '仅用于文件/异步转录。实时流式固定使用 Solaria-1；Solaria-3 仅支持预录音频（EU 核心语言）。',
      },
      {
        key: 'languageHints',
        label: '语言提示 (Language Hints)',
        type: 'text',
        required: false,
        placeholder: 'zh, en',
        description: '用逗号分隔的语言代码。留空启用自动语言检测。例如: zh, en, ja',
      },
    ],
  }

  async connect(config: ProviderConfig): Promise<void> {
    const apiKey = config.apiKey as string
    if (!apiKey) {
      this.emitError(this.createError('MISSING_API_KEY', '请提供 Gladia API Key'))
      return
    }

    await this.connectProxy({
      config,
      path: '/ws/gladia',
      params: new URLSearchParams({
        apiKey,
        model: GLADIA_DEFAULT_MODEL,
        language: (config.language as string) || '',
      }),
      secrets: { apiKey },
    })
  }
}
