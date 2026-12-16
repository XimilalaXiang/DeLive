import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type {
  ApiRecordingStatus,
  ApiTagData,
  ApiTopicData,
  CaptionStyle,
  ElectronAPI,
  SessionDetail,
  SessionSummary,
} from '../shared/electronApi'

const electronAPI: ElectronAPI = {
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  exportSessionPdf: (html: string, defaultName: string) => ipcRenderer.invoke('export-session-pdf', html, defaultName),
  exportSessionMarkdownToVault: (markdown: string, baseName: string) => ipcRenderer.invoke('export-session-markdown-vault', markdown, baseName),
  configureAiCredentialProxy: (baseUrl: string) => ipcRenderer.invoke('ai-credential-proxy-configure', baseUrl),
  minimizeToTray: () => ipcRenderer.invoke('minimize-to-tray'),
  windowMinimize: (source?: string) => ipcRenderer.invoke('window-minimize', source),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close'),
  windowIsMaximized: () => ipcRenderer.invoke('window-is-maximized') as Promise<boolean>,

  getAutoLaunch: () => ipcRenderer.invoke('get-auto-launch') as Promise<boolean>,
  setAutoLaunch: (enable: boolean) => ipcRenderer.invoke('set-auto-launch', enable) as Promise<boolean>,
  pickFilePath: (options) => ipcRenderer.invoke('pick-file-path', options) as Promise<string | null>,
  pathExists: (targetPath: string) => ipcRenderer.invoke('path-exists', targetPath) as Promise<boolean>,
  getPathForFile: (file) => webUtils.getPathForFile(file),
  decodeAudioToWav: (filePath, sampleRate) => ipcRenderer.invoke('decode-audio-to-wav', filePath, sampleRate),

  localRuntimeGetStatus: (runtimeId: string, options) =>
    ipcRenderer.invoke('local-runtime-get-status', runtimeId, options),
  localRuntimeOpenModelsPath: (runtimeId: string) =>
    ipcRenderer.invoke('local-runtime-open-models-path', runtimeId),
  localRuntimeListModels: (runtimeId: string) =>
    ipcRenderer.invoke('local-runtime-list-models', runtimeId),
  localRuntimeImportModel: (runtimeId: string, sourcePath: string) =>
    ipcRenderer.invoke('local-runtime-import-model', runtimeId, sourcePath),
  localRuntimeImportBinary: (runtimeId: string, sourcePath: string) =>
    ipcRenderer.invoke('local-runtime-import-binary', runtimeId, sourcePath),
  localRuntimeDownloadModel: (runtimeId: string, urlString: string) =>
    ipcRenderer.invoke('local-runtime-download-model', runtimeId, urlString),
  localRuntimeDownloadBinary: (runtimeId: string, urlString: string, expectedSha256?: string) =>
    ipcRenderer.invoke('local-runtime-download-binary', runtimeId, urlString, expectedSha256),
  localRuntimeStart: (runtimeId: string, options) =>
    ipcRenderer.invoke('local-runtime-start', runtimeId, options),
  localRuntimeStop: (runtimeId: string, options) =>
    ipcRenderer.invoke('local-runtime-stop', runtimeId, options),

  getDesktopSources: () => ipcRenderer.invoke('get-desktop-sources'),
  selectSource: (sourceId: string) => ipcRenderer.invoke('select-source', sourceId),
  cancelSourceSelection: () => ipcRenderer.invoke('cancel-source-selection'),
  onShowSourcePicker: (callback: () => void) => {
    const listener = () => callback()
    ipcRenderer.on('show-source-picker', listener)
    return () => ipcRenderer.removeListener('show-source-picker', listener)
  },

  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  downloadUpdate: () => ipcRenderer.invoke('download-update'),
  installUpdate: () => ipcRenderer.invoke('install-update'),
  onCheckingForUpdate: (callback: () => void) => {
    const listener = () => callback()
    ipcRenderer.on('checking-for-update', listener)
    return () => ipcRenderer.removeListener('checking-for-update', listener)
  },
  onUpdateAvailable: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, info: { version: string; releaseDate?: string; releaseNotes?: string }) => callback(info)
    ipcRenderer.on('update-available', listener)
    return () => ipcRenderer.removeListener('update-available', listener)
  },
  onUpdateNotAvailable: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, info: { version: string }) => callback(info)
    ipcRenderer.on('update-not-available', listener)
    return () => ipcRenderer.removeListener('update-not-available', listener)
  },
  onDownloadProgress: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: { percent: number; bytesPerSecond: number; transferred: number; total: number }) => callback(progress)
    ipcRenderer.on('download-progress', listener)
    return () => ipcRenderer.removeListener('download-progress', listener)
  },
  onUpdateDownloaded: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, info: { version: string }) => callback(info)
    ipcRenderer.on('update-downloaded', listener)
    return () => ipcRenderer.removeListener('update-downloaded', listener)
  },
  onUpdateError: (callback: (error: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, error: string) => callback(error)
    ipcRenderer.on('update-error', listener)
    return () => ipcRenderer.removeListener('update-error', listener)
  },

  captionToggle: (enable?: boolean, source?: string) =>
    ipcRenderer.invoke('caption-toggle', enable, source) as Promise<boolean>,
  captionGetStatus: () => ipcRenderer.invoke('caption-get-status'),
  captionUpdateText: (
    stableText: string,
    activeText: string,
    isFinal: boolean,
    translatedStableText = '',
    translatedActiveText = '',
  ) => ipcRenderer.invoke(
    'caption-update-text',
    stableText,
    activeText,
    isFinal,
    translatedStableText,
    translatedActiveText,
  ),
  captionAppendText: (
    stableTextDelta: string,
    activeText: string,
    isFinal: boolean,
    translatedStableTextDelta = '',
    translatedActiveText = '',
    reset = false,
  ) => ipcRenderer.invoke(
    'caption-append-text',
    stableTextDelta,
    activeText,
    isFinal,
    translatedStableTextDelta,
    translatedActiveText,
    reset,
  ),
  captionUpdateStyle: (style) => ipcRenderer.invoke('caption-update-style', style),
  captionToggleDraggable: (draggable?: boolean) =>
    ipcRenderer.invoke('caption-toggle-draggable', draggable) as Promise<boolean>,
  captionSetInteractive: (interactive: boolean) =>
    ipcRenderer.invoke('caption-set-interactive', interactive) as Promise<boolean>,
  captionGetBounds: () => ipcRenderer.invoke('caption-get-bounds'),
  captionSetBounds: (bounds) => ipcRenderer.invoke('caption-set-bounds', bounds) as Promise<boolean>,
  captionResetPosition: () => ipcRenderer.invoke('caption-reset-position') as Promise<boolean>,
  onCaptionStatusChanged: (callback: (enabled: boolean) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, enabled: boolean) => callback(enabled)
    ipcRenderer.on('caption-status-changed', listener)
    return () => ipcRenderer.removeListener('caption-status-changed', listener)
  },
  onCaptionTextUpdate: (callback) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      data: {
        stableText: string
        activeText: string
        translatedStableText: string
        translatedActiveText: string
        text: string
        translatedText: string
        isFinal: boolean
      },
    ) => callback(data)
    ipcRenderer.on('caption-text-update', listener)
    return () => ipcRenderer.removeListener('caption-text-update', listener)
  },
  onCaptionStyleUpdate: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, style: CaptionStyle) => callback(style)
    ipcRenderer.on('caption-style-update', listener)
    return () => ipcRenderer.removeListener('caption-style-update', listener)
  },
  onCaptionDraggableChanged: (callback: (draggable: boolean) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, draggable: boolean) => callback(draggable)
    ipcRenderer.on('caption-draggable-changed', listener)
    return () => ipcRenderer.removeListener('caption-draggable-changed', listener)
  },
  onCaptionInteractiveChanged: (callback: (interactive: boolean) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, interactive: boolean) => callback(interactive)
    ipcRenderer.on('caption-interactive-changed', listener)
    return () => ipcRenderer.removeListener('caption-interactive-changed', listener)
  },
  captionOpenSettings: () => ipcRenderer.invoke('caption-open-settings'),
  onOpenCaptionSettings: (callback: () => void) => {
    const listener = () => callback()
    ipcRenderer.on('open-caption-settings', listener)
    return () => ipcRenderer.removeListener('open-caption-settings', listener)
  },

  onToggleRecording: (callback: () => void) => {
    const listener = () => callback()
    ipcRenderer.on('toggle-recording', listener)
    return () => ipcRenderer.removeListener('toggle-recording', listener)
  },

  apiNotifySessionStart: (sessionId: string) => {
    ipcRenderer.send('api-notify-session-start', sessionId)
  },
  apiNotifySessionEnd: (sessionId: string) => {
    ipcRenderer.send('api-notify-session-end', sessionId)
  },

  onApiGetSessions: (callback: (event: unknown, requestId: number) => void) => {
    const listener = (event: Electron.IpcRendererEvent, requestId: number) => callback(event, requestId)
    ipcRenderer.on('api-get-sessions', listener)
    return () => ipcRenderer.removeListener('api-get-sessions', listener)
  },
  apiRespondSessions: (requestId: number, sessions: SessionSummary[]) => {
    ipcRenderer.send('api-respond-sessions', requestId, sessions)
  },
  onApiGetSessionDetail: (callback: (event: unknown, requestId: number, sessionId: string) => void) => {
    const listener = (event: Electron.IpcRendererEvent, requestId: number, sessionId: string) => callback(event, requestId, sessionId)
    ipcRenderer.on('api-get-session-detail', listener)
    return () => ipcRenderer.removeListener('api-get-session-detail', listener)
  },
  apiRespondSessionDetail: (requestId: number, session: SessionDetail | null) => {
    ipcRenderer.send('api-respond-session-detail', requestId, session)
  },
  onApiSearchSessions: (callback: (event: unknown, requestId: number, query: string) => void) => {
    const listener = (event: Electron.IpcRendererEvent, requestId: number, query: string) => callback(event, requestId, query)
    ipcRenderer.on('api-search-sessions', listener)
    return () => ipcRenderer.removeListener('api-search-sessions', listener)
  },
  apiRespondSearchSessions: (requestId: number, sessions: SessionSummary[]) => {
    ipcRenderer.send('api-respond-search-sessions', requestId, sessions)
  },
  onApiGetTopics: (callback: (event: unknown, requestId: number) => void) => {
    const listener = (event: Electron.IpcRendererEvent, requestId: number) => callback(event, requestId)
    ipcRenderer.on('api-get-topics', listener)
    return () => ipcRenderer.removeListener('api-get-topics', listener)
  },
  apiRespondTopics: (requestId: number, topics: ApiTopicData[]) => {
    ipcRenderer.send('api-respond-topics', requestId, topics)
  },
  onApiGetTags: (callback: (event: unknown, requestId: number) => void) => {
    const listener = (event: Electron.IpcRendererEvent, requestId: number) => callback(event, requestId)
    ipcRenderer.on('api-get-tags', listener)
    return () => ipcRenderer.removeListener('api-get-tags', listener)
  },
  apiRespondTags: (requestId: number, tags: ApiTagData[]) => {
    ipcRenderer.send('api-respond-tags', requestId, tags)
  },
  onApiGetRecordingStatus: (callback: (event: unknown, requestId: number) => void) => {
    const listener = (event: Electron.IpcRendererEvent, requestId: number) => callback(event, requestId)
    ipcRenderer.on('api-get-recording-status', listener)
    return () => ipcRenderer.removeListener('api-get-recording-status', listener)
  },
  apiRespondRecordingStatus: (requestId: number, status: ApiRecordingStatus) => {
    ipcRenderer.send('api-respond-recording-status', requestId, status)
  },

  apiUpdateOpenApiConfig: (config: { enabled: boolean; token: string }) => {
    ipcRenderer.send('api-update-open-api-config', config)
  },

  cloudBackupTest: (config) => ipcRenderer.invoke('cloud-backup-test', config),
  cloudBackupUpload: (config, jsonData) => ipcRenderer.invoke('cloud-backup-upload', config, jsonData),
  cloudBackupList: (config) => ipcRenderer.invoke('cloud-backup-list', config),
  cloudBackupDownload: (config, key) => ipcRenderer.invoke('cloud-backup-download', config, key),
  cloudBackupDelete: (config, key) => ipcRenderer.invoke('cloud-backup-delete', config, key),

  langChange: (lang: string) => ipcRenderer.invoke('lang:change', lang),
  getProxyPort: () => ipcRenderer.invoke('get-proxy-port') as Promise<number>,

  isElectron: true,
  platform: process.platform as 'win32' | 'darwin' | 'linux',

  exportDiagnostics: (payload) => ipcRenderer.invoke('export-diagnostics', payload),

  safeStorageSet: (key: string, value: string) => ipcRenderer.invoke('safe-storage-set', key, value) as Promise<boolean>,
  safeStorageGet: (key: string) => ipcRenderer.invoke('safe-storage-get', key) as Promise<string | null>,
  safeStorageDelete: (key: string) => ipcRenderer.invoke('safe-storage-delete', key) as Promise<boolean>,
  safeStorageAvailable: () => ipcRenderer.invoke('safe-storage-available') as Promise<boolean>,
  safeStorageBackend: () => ipcRenderer.invoke('safe-storage-backend') as Promise<string>,

  supportsAutoLaunch: process.platform === 'win32' || process.platform === 'darwin',
  supportsAutoUpdate: process.platform !== 'linux' || Boolean(process.env.APPIMAGE),
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)
