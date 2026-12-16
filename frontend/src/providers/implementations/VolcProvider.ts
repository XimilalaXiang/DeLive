/**
 * 火山引擎 ASR Provider 实现
 * 
 * 由于浏览器原生 WebSocket 不支持自定义 HTTP Headers，
 * 而火山引擎需要通过 Headers 传递认证信息，
 * 因此通过本地代理服务器转发 WebSocket 连接。
 */

import { ProxyWebSocketProvider } from '../proxyWebSocketProvider'
import type {
  ASRProviderInfo,
  ProviderConfig,
  ASRVendor,
} from '../../types/asr'


export class VolcProvider extends ProxyWebSocketProvider {
  readonly id: ASRVendor = 'volc' as ASRVendor

  readonly info: ASRProviderInfo = {
    id: 'volc' as ASRVendor,
    name: '火山引擎',
    description: '字节跳动旗下语音识别服务，支持中文优化，实时 + 文件转录',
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
          acceptedFileKinds: ['audio'],
        },
      },
      supportsConfigTest: true,
    },
    requiredConfigKeys: ['appKey', 'accessKey'],
    supportedLanguages: ['zh', 'en', 'ja', 'ko'],
    website: 'https://www.volcengine.com/product/speech',
    docsUrl: 'https://www.volcengine.com/docs/6561/80818',
    configFields: [
      {
        key: 'appKey',
        label: 'APP ID',
        type: 'password',
        required: true,
        placeholder: '输入你的 APP ID',
        description: '从火山引擎控制台获取',
      },
      {
        key: 'accessKey',
        label: 'Access Token',
        type: 'password',
        required: true,
        placeholder: '输入你的 Access Token',
        description: '从火山引擎控制台获取',
      },
      {
        key: 'languageHints',
        label: '语言提示',
        type: 'text',
        required: false,
        placeholder: 'zh, en',
        description: '用逗号分隔的语言代码',
      },
    ],
  }

  async connect(config: ProviderConfig): Promise<void> {
    const appKey = config.appKey as string
    const accessKey = config.accessKey as string
    if (!appKey || !accessKey) {
      this.emitError(this.createError('MISSING_CREDENTIALS', '请提供 App Key 和 Access Key'))
      return
    }

    await this.connectProxy({
      config,
      path: '/ws/volc',
      params: new URLSearchParams({
        appKey,
        accessKey,
        language: (config.language as string) || '',
        modelV2: 'true',
        bidiStreaming: 'true',
        enableDdc: 'true',
      }),
      secrets: { appKey, accessKey },
    })
  }
}
