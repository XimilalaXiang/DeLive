/**
 * 60db STT Realtime ASR Provider 实现
 *
 * 通过本地代理连接 60db Realtime STT API，
 * 代理负责 API Key 隐藏和协议归一化（两阶段 finals → 统一 partial/final）。
 *
 * Docs: https://docs.60db.ai/api-reference/websocket/stt
 */

import { ProxyWebSocketProvider } from '../proxyWebSocketProvider'
import type {
  ASRProviderInfo,
  ProviderConfig,
} from '../../types/asr'
import { ASRVendor } from '../../types/asr'
import {
  SIXTYDB_SUPPORTED_LANGUAGES,
} from '../../types/asr/vendors/sixtydb'


export class SixtydbProvider extends ProxyWebSocketProvider {
  readonly id = ASRVendor.Sixtydb

  readonly info: ASRProviderInfo = {
    id: ASRVendor.Sixtydb,
    name: '60db',
    description:
      '60db 实时语音转录，支持 ~40 种语言（含印度语系 + 英语混合切换），基于句子的连续模式，可选说话人分离',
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
        // Files go to the REST /stt endpoint, not the realtime WebSocket.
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
    supportedLanguages: [...SIXTYDB_SUPPORTED_LANGUAGES],
    website: 'https://60db.ai',
    docsUrl: 'https://docs.60db.ai/api-reference/websocket/stt',
    configFields: [
      {
        key: 'apiKey',
        label: 'API Key',
        type: 'password',
        required: true,
        placeholder: 'sk_live_...',
        description: '从 docs.60db.ai 获取 API Key',
      },
      {
        key: 'languageHints',
        label: '语言提示 (Language Hints)',
        type: 'text',
        required: false,
        placeholder: 'en, hi',
        description: '用逗号分隔的 ISO 639-1 语言代码（最多 5 个）。留空则自动检测语言。',
      },
    ],
  }

  async connect(config: ProviderConfig): Promise<void> {
    const apiKey = config.apiKey as string
    if (!apiKey) {
      const error = this.createError('MISSING_API_KEY', '请提供 60db API Key')
      this.emitError(error)
      throw new Error(error.message)
    }

    const params = new URLSearchParams({
      apiKey,
      language: (config.language as string) || '',
    })
    const hints = config.languageHints as string[] | string | undefined
    if (hints) {
      const hintsStr = Array.isArray(hints) ? hints.join(',') : hints
      if (hintsStr) params.set('languageHints', hintsStr)
    }

    await this.connectProxy({
      config,
      path: '/ws/sixtydb',
      params,
      secrets: { apiKey },
    })
  }

  protected override handleExtraProxyMessage(msg: Record<string, unknown>): void {
    if (msg.type === 'session_stopped') {
      console.log('[sixtydb] 会话已停止')
      this.wsReady = false
      this.setState('idle')
    }
  }
}
