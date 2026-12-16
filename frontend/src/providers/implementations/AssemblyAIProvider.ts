/**
 * AssemblyAI Streaming ASR Provider 实现
 *
 * 通过本地代理连接 AssemblyAI Streaming v3 API，
 * 代理负责 Authorization header 认证（浏览器 WebSocket 不支持自定义 Headers）。
 */

import { ProxyWebSocketProvider } from '../proxyWebSocketProvider'
import type {
  ASRProviderInfo,
  ProviderConfig,
  ASRVendor,
} from '../../types/asr'
import {
  ASSEMBLYAI_DEFAULT_MODEL,
  ASSEMBLYAI_SUPPORTED_LANGUAGES,
} from '../../types/asr/vendors/assemblyai'


export class AssemblyAIProvider extends ProxyWebSocketProvider {
  readonly id: ASRVendor = 'assemblyai' as ASRVendor

  readonly info: ASRProviderInfo = {
    id: 'assemblyai' as ASRVendor,
    name: 'AssemblyAI',
    description: 'AssemblyAI 实时语音转录 + 文件转录，支持 99+ 种语言、说话人分离',
    type: 'cloud',
    supportsStreaming: true,
    capabilities: {
      audioInputMode: 'pcm16',
      audioProfile: {
        payloadFormat: 'pcm16',
        sampleRateHz: 16000,
        channels: 1,
        preferredChunkMs: 50,
      },
      transport: {
        type: 'realtime',
        captureRestartStrategy: 'reuse-session',
      },
      prompting: {
        supportsLanguageHints: false,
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
    supportedLanguages: [...ASSEMBLYAI_SUPPORTED_LANGUAGES],
    website: 'https://www.assemblyai.com/dashboard',
    docsUrl: 'https://www.assemblyai.com/docs/speech-to-text/streaming',
    configFields: [
      {
        key: 'apiKey',
        label: 'API Key',
        type: 'password',
        required: true,
        placeholder: '输入你的 AssemblyAI API Key',
        description: '从 assemblyai.com/dashboard 获取 API Key',
      },
    ],
  }

  async connect(config: ProviderConfig): Promise<void> {
    const apiKey = config.apiKey as string
    if (!apiKey) {
      this.emitError(this.createError('MISSING_API_KEY', '请提供 AssemblyAI API Key'))
      return
    }

    await this.connectProxy({
      config,
      path: '/ws/assemblyai',
      params: new URLSearchParams({
        apiKey,
        model: ASSEMBLYAI_DEFAULT_MODEL,
      }),
      secrets: { apiKey },
    })
  }

  protected override getAudioEndMessage(): Record<string, unknown> | null {
    return { type: 'terminate' }
  }
}
