import type {
  AiPostProcessConfig,
  AppSettings,
  CaptionStyle,
  CloudBackupConfig,
  ProviderConfigData,
  Tag,
  Topic,
  TranscriptSession,
} from '../types'
import { getSessions, saveSessions } from './sessionStorage'
import { getSettings, getTags, getTopics, saveSettings, saveTags, saveTopics } from './settingsStorage'
import { normalizeTranscriptSessions } from './sessionSchema'
import { getDefaultSettings } from './storageShared'
import { formatDate } from './storageUtils'

export const CURRENT_BACKUP_VERSION = '3.0'
export const CURRENT_BACKUP_SCHEMA_VERSION = 3

export function mergeProviderApiKeys(
  current?: Record<string, ProviderConfigData>,
  incoming?: Record<string, ProviderConfigData>,
): Record<string, ProviderConfigData> | undefined {
  if (!incoming) return current
  if (!current) return incoming

  const merged = { ...incoming }
  for (const [vendor, cfg] of Object.entries(current)) {
    if (!cfg.apiKey && !cfg.appKey && !cfg.accessKey && !cfg.apiToken) continue
    if (!merged[vendor]) {
      merged[vendor] = cfg
    } else {
      merged[vendor] = {
        ...merged[vendor],
        ...(cfg.apiKey ? { apiKey: cfg.apiKey } : {}),
        ...(cfg.appKey ? { appKey: cfg.appKey } : {}),
        ...(cfg.accessKey ? { accessKey: cfg.accessKey } : {}),
        ...(cfg.apiToken ? { apiToken: cfg.apiToken } : {}),
      }
    }
  }
  return merged
}

export interface BackupData {
  version: string
  schemaVersion?: number
  exportedAt: string
  appVersion?: string
  checksum?: string
  sessions: TranscriptSession[]
  tags: Tag[]
  settings: AppSettings
  topics?: Topic[]
}

export async function computeBackupChecksum(data: BackupData): Promise<string> {
  const { checksum: _checksum, ...rest } = data
  const payload = new TextEncoder().encode(JSON.stringify(rest))
  const digest = await crypto.subtle.digest('SHA-256', payload)
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function verifyBackupChecksum(data: BackupData): Promise<'valid' | 'invalid' | 'missing'> {
  if (!data.checksum) return 'missing'
  try {
    return await computeBackupChecksum(data) === data.checksum ? 'valid' : 'invalid'
  } catch {
    return 'invalid'
  }
}

export function getBackupValidationErrors(data: unknown): string[] {
  if (!isRecord(data)) {
    return ['Backup payload must be an object']
  }

  const errors: string[] = []

  if (typeof data.version !== 'string' || data.version.trim().length === 0) {
    errors.push('Missing or invalid "version"')
  }

  if (data.schemaVersion !== undefined && (typeof data.schemaVersion !== 'number' || !Number.isFinite(data.schemaVersion))) {
    errors.push('Invalid "schemaVersion"')
  }

  if (data.exportedAt !== undefined && typeof data.exportedAt !== 'string') {
    errors.push('Invalid "exportedAt"')
  }

  if (!Array.isArray(data.sessions)) {
    errors.push('Missing or invalid "sessions" array')
  } else {
    data.sessions.forEach((session, index) => {
      if (!isRecord(session)) {
        errors.push(`sessions[${index}] must be an object`)
      }
    })
  }

  if (!Array.isArray(data.tags)) {
    errors.push('Missing or invalid "tags" array')
  } else {
    data.tags.forEach((tag, index) => {
      if (!isRecord(tag)) {
        errors.push(`tags[${index}] must be an object`)
      }
    })
  }

  if (!isRecord(data.settings)) {
    errors.push('Missing or invalid "settings" object')
  }

  return errors
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
}

function normalizeTag(value: unknown): Tag | null {
  if (!isRecord(value)) {
    return null
  }

  const id = typeof value.id === 'string' ? value.id.trim() : ''
  const name = typeof value.name === 'string' ? value.name.trim() : ''
  if (!id || !name) {
    return null
  }

  return {
    id,
    name,
    color: typeof value.color === 'string' && value.color.trim().length > 0
      ? value.color
      : 'blue',
  }
}

function normalizeProviderConfigs(value: unknown): Record<string, ProviderConfigData> | undefined {
  if (!isRecord(value)) {
    return undefined
  }

  return Object.fromEntries(
    Object.entries(value).map(([providerId, config]) => [
      providerId,
      isRecord(config) ? { ...(config as ProviderConfigData) } : {},
    ]),
  )
}

function normalizeCaptionStyle(
  value: unknown,
  fallback: CaptionStyle | undefined,
): CaptionStyle | undefined {
  if (!fallback) {
    return undefined
  }

  if (!isRecord(value)) {
    return fallback
  }

  return {
    ...fallback,
    ...(value as Partial<CaptionStyle>),
  }
}

function normalizeAiPostProcessConfig(value: unknown): AiPostProcessConfig | undefined {
  if (!isRecord(value)) {
    return undefined
  }

  const provider = value.provider === 'openai-compatible'
    ? value.provider
    : 'openai-compatible'
  const promptLanguage = value.promptLanguage === 'en' || value.promptLanguage === 'zh' || value.promptLanguage === 'ko'
    ? value.promptLanguage
    : undefined
  const modelAssignment = isRecord(value.modelAssignment)
    ? Object.fromEntries(
      Object.entries(value.modelAssignment).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
    )
    : undefined

  return {
    enabled: typeof value.enabled === 'boolean' ? value.enabled : undefined,
    provider,
    baseUrl: typeof value.baseUrl === 'string' ? value.baseUrl : undefined,
    model: typeof value.model === 'string' ? value.model : undefined,
    apiKey: typeof value.apiKey === 'string' ? value.apiKey : undefined,
    promptLanguage,
    availableModels: Array.isArray(value.availableModels)
      ? normalizeStringArray(value.availableModels)
      : undefined,
    selectedModels: Array.isArray(value.selectedModels)
      ? normalizeStringArray(value.selectedModels)
      : undefined,
    defaultModel: typeof value.defaultModel === 'string' ? value.defaultModel : undefined,
    modelAssignment,
    correctionMode: value.correctionMode === 'quick' || value.correctionMode === 'review'
      ? value.correctionMode
      : undefined,
    preferCorrectedText: value.preferCorrectedText === 'auto'
      || value.preferCorrectedText === 'original'
      || value.preferCorrectedText === 'corrected'
      ? value.preferCorrectedText
      : undefined,
    enableStreaming: typeof value.enableStreaming === 'boolean' ? value.enableStreaming : undefined,
  }
}

function normalizeCloudBackupConfig(value: unknown): CloudBackupConfig | undefined {
  if (!isRecord(value)) return undefined

  const config: CloudBackupConfig = {
    enabled: typeof value.enabled === 'boolean' ? value.enabled : false,
    provider: value.provider === 's3' || value.provider === 'webdav' ? value.provider : 's3',
    autoBackupOnComplete: typeof value.autoBackupOnComplete === 'boolean' ? value.autoBackupOnComplete : false,
  }

  if (isRecord(value.s3)) {
    config.s3 = {
      endpoint: typeof value.s3.endpoint === 'string' ? value.s3.endpoint : '',
      region: typeof value.s3.region === 'string' ? value.s3.region : '',
      bucket: typeof value.s3.bucket === 'string' ? value.s3.bucket : '',
      prefix: typeof value.s3.prefix === 'string' ? value.s3.prefix : '',
      accessKeyId: typeof value.s3.accessKeyId === 'string' ? value.s3.accessKeyId : '',
      secretAccessKey: typeof value.s3.secretAccessKey === 'string' ? value.s3.secretAccessKey : '',
      ...(typeof value.s3.forcePathStyle === 'boolean' ? { forcePathStyle: value.s3.forcePathStyle } : {}),
    }
  }
  if (isRecord(value.webdav)) {
    config.webdav = {
      url: typeof value.webdav.url === 'string' ? value.webdav.url : '',
      username: typeof value.webdav.username === 'string' ? value.webdav.username : '',
      password: typeof value.webdav.password === 'string' ? value.webdav.password : '',
      basePath: typeof value.webdav.basePath === 'string' ? value.webdav.basePath : '',
    }
  }

  return config
}

function normalizeSettings(value: unknown): AppSettings {
  const defaults = getDefaultSettings()
  const record = isRecord(value) ? value : {}

  return {
    ...defaults,
    apiKey: typeof record.apiKey === 'string' ? record.apiKey : defaults.apiKey,
    languageHints: Array.isArray(record.languageHints)
      ? normalizeStringArray(record.languageHints)
      : defaults.languageHints,
    currentVendor: typeof record.currentVendor === 'string' ? record.currentVendor : undefined,
    providerConfigs: normalizeProviderConfigs(record.providerConfigs),
    autoCheckUpdate: typeof record.autoCheckUpdate === 'boolean' ? record.autoCheckUpdate : undefined,
    captionStyle: normalizeCaptionStyle(record.captionStyle, defaults.captionStyle),
    colorTheme: typeof record.colorTheme === 'string' ? record.colorTheme : undefined,
    aiPostProcess: {
      ...defaults.aiPostProcess,
      ...(normalizeAiPostProcessConfig(record.aiPostProcess) || {}),
    },
    openApi: {
      ...defaults.openApi,
      ...(isRecord(record.openApi) ? {
        enabled: typeof record.openApi.enabled === 'boolean' ? record.openApi.enabled : false,
        // Never import a bearer token from a backup; the importing machine
        // keeps its own token (or regenerates one when the API is enabled).
        token: '',
      } : {}),
    },
    cloudBackup: {
      ...defaults.cloudBackup,
      ...(normalizeCloudBackupConfig(record.cloudBackup) || {}),
    },
  }
}

export function sanitizeSettingsForBackup(settings: AppSettings): AppSettings {
  if (!settings.openApi?.token) return settings
  return {
    ...settings,
    openApi: {
      ...settings.openApi,
      token: '',
    },
  }
}

export async function exportAllData(): Promise<void> {
  const data = await buildBackupData()

  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `desktoplive_backup_${formatDate(Date.now())}.json`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export async function buildBackupData(): Promise<BackupData> {
  const data: BackupData = {
    version: CURRENT_BACKUP_VERSION,
    schemaVersion: CURRENT_BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    appVersion: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'unknown',
    sessions: normalizeTranscriptSessions(await getSessions()),
    tags: getTags(),
    settings: sanitizeSettingsForBackup(getSettings()),
    topics: getTopics(),
  }
  try {
    data.checksum = await computeBackupChecksum(data)
  } catch {
    // crypto.subtle is unavailable in some test/non-secure contexts; export still works.
  }
  return data
}

export function validateBackupData(data: unknown): data is BackupData {
  return getBackupValidationErrors(data).length === 0
}

export function upgradeBackupData(data: BackupData): BackupData {
  return {
    version: CURRENT_BACKUP_VERSION,
    schemaVersion: CURRENT_BACKUP_SCHEMA_VERSION,
    exportedAt: data.exportedAt || new Date().toISOString(),
    appVersion: data.appVersion,
    sessions: normalizeTranscriptSessions(data.sessions),
    tags: data.tags
      .map(normalizeTag)
      .filter((tag): tag is Tag => tag !== null),
    settings: normalizeSettings(data.settings),
    topics: Array.isArray(data.topics)
      ? data.topics.filter((t): t is Topic => isRecord(t) && typeof (t as Record<string, unknown>).id === 'string' && typeof (t as Record<string, unknown>).name === 'string')
      : [],
  }
}

export async function importDataOverwrite(
  data: BackupData,
): Promise<{ sessions: number; tags: number; topics: number }> {
  const normalized = upgradeBackupData(data)
  await saveSessions(normalized.sessions)
  saveTags(normalized.tags)
  if (normalized.topics?.length) {
    saveTopics(normalized.topics)
  }

  const currentSettings = getSettings()
  const mergedProviderConfigs = mergeProviderApiKeys(
    currentSettings.providerConfigs,
    normalized.settings.providerConfigs,
  )
  saveSettings({
    ...normalized.settings,
    apiKey: currentSettings.apiKey || normalized.settings.apiKey,
    providerConfigs: mergedProviderConfigs,
    openApi: {
      ...normalized.settings.openApi,
      token: currentSettings.openApi?.token || '',
    },
  })

  return {
    sessions: normalized.sessions.length,
    tags: normalized.tags.length,
    topics: normalized.topics?.length ?? 0,
  }
}

export async function importDataMerge(
  data: BackupData,
): Promise<{ sessions: number; tags: number; topics: number; newSessions: number; newTags: number; newTopics: number }> {
  const normalized = upgradeBackupData(data)
  const existingSessions = await getSessions()
  const existingTags = getTags()
  const existingTopics = getTopics()

  const existingSessionIds = new Set(existingSessions.map((session) => session.id))
  const newSessions = normalized.sessions.filter((session) => !existingSessionIds.has(session.id))
  const mergedSessions = [...existingSessions, ...newSessions]
  await saveSessions(mergedSessions)

  const existingTagIds = new Set(existingTags.map((tag) => tag.id))
  const newTags = normalized.tags.filter((tag) => !existingTagIds.has(tag.id))
  const mergedTags = [...existingTags, ...newTags]
  saveTags(mergedTags)

  const existingTopicIds = new Set(existingTopics.map((topic) => topic.id))
  const incomingTopics = normalized.topics ?? []
  const newTopicsArr = incomingTopics.filter((topic) => !existingTopicIds.has(topic.id))
  const mergedTopics = [...existingTopics, ...newTopicsArr]
  saveTopics(mergedTopics)

  return {
    sessions: mergedSessions.length,
    tags: mergedTags.length,
    topics: mergedTopics.length,
    newSessions: newSessions.length,
    newTags: newTags.length,
    newTopics: newTopicsArr.length,
  }
}
