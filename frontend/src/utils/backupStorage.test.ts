import { describe, expect, it } from 'vitest'
import {
  CURRENT_BACKUP_SCHEMA_VERSION,
  CURRENT_BACKUP_VERSION,
  getBackupValidationErrors,
  computeBackupChecksum,
  mergeProviderApiKeys,
  sanitizeSettingsForBackup,
  verifyBackupChecksum,
  upgradeBackupData,
  validateBackupData,
  type BackupData,
} from './backupStorage'
import type { AppSettings } from '../types'

describe('backupStorage', () => {
  it('validates top-level backup structure with nested object arrays', () => {
    expect(validateBackupData({
      version: '1.1',
      exportedAt: '2026-03-09T00:00:00Z',
      sessions: [{ id: 'session-1' }],
      tags: [{ id: 'tag-1', name: 'Important' }],
      settings: { apiKey: '', languageHints: ['zh', 'en'] },
    })).toBe(true)

    expect(validateBackupData({
      version: '1.1',
      exportedAt: '2026-03-09T00:00:00Z',
      sessions: ['bad'],
      tags: [],
      settings: {},
    })).toBe(false)

    expect(validateBackupData({
      version: '1.1',
      exportedAt: '2026-03-09T00:00:00Z',
      sessions: [],
      tags: ['bad'],
      settings: {},
    })).toBe(false)

    expect(getBackupValidationErrors({
      version: '',
      sessions: ['bad'],
      tags: ['bad'],
      settings: null,
    })).toEqual([
      'Missing or invalid "version"',
      'sessions[0] must be an object',
      'tags[0] must be an object',
      'Missing or invalid "settings" object',
    ])
  })

  it('upgrades legacy backup data into current schema', () => {
    const upgraded = upgradeBackupData({
      version: '1.1',
      exportedAt: '2026-03-09T00:00:00Z',
      sessions: [
        {
          id: 'legacy-session',
          createdAt: 1000,
          updatedAt: 2000,
          transcript: 'hello world',
          tokens: [{ text: 'hello world', startMs: 0, endMs: 1000 }],
          tags: ['ignored'],
        } as never,
      ],
      tags: [
        { id: 'tag-1', name: 'Important', color: 'green' },
        { id: '', name: 'invalid' } as never,
      ],
      settings: {
        apiKey: 'legacy-key',
        languageHints: ['zh', 'en'],
      },
    })

    expect(upgraded.version).toBe(CURRENT_BACKUP_VERSION)
    expect(upgraded.schemaVersion).toBe(CURRENT_BACKUP_SCHEMA_VERSION)
    expect(upgraded.sessions).toHaveLength(1)
    expect(upgraded.sessions[0]).toEqual(expect.objectContaining({
      id: 'legacy-session',
      schemaVersion: 4,
      transcript: 'hello world',
      tagIds: [],
      speakers: [],
      segments: [],
      status: 'completed',
    }))
    expect(upgraded.tags).toEqual([
      { id: 'tag-1', name: 'Important', color: 'green' },
    ])
    expect(upgraded.settings).toEqual(expect.objectContaining({
      apiKey: 'legacy-key',
      languageHints: ['zh', 'en'],
    }))
    expect(upgraded.settings.captionStyle).toBeDefined()
  })

  it('never imports an Open API token from a backup', () => {
    const upgraded = upgradeBackupData({
      version: CURRENT_BACKUP_VERSION,
      exportedAt: '2026-12-15T00:00:00Z',
      sessions: [],
      tags: [],
      settings: {
        languageHints: ['zh'],
        openApi: { enabled: true, token: 'dlv_from_backup' },
      } as AppSettings,
    })

    expect(upgraded.settings.openApi?.enabled).toBe(true)
    expect(upgraded.settings.openApi?.token).toBe('')
  })

  it('strips the Open API token when exporting settings', () => {
    const settings = {
      languageHints: ['zh'],
      openApi: { enabled: true, token: 'dlv_local_token' },
    } as AppSettings

    const sanitized = sanitizeSettingsForBackup(settings)
    expect(sanitized.openApi?.token).toBe('')
    expect(settings.openApi?.token).toBe('dlv_local_token')
  })

  it('merges apiToken-only provider credentials', () => {
    const merged = mergeProviderApiKeys(
      { cloudflare: { apiToken: 'local-api-token' } },
      { cloudflare: { apiToken: '' } },
    )

    expect(merged?.cloudflare.apiToken).toBe('local-api-token')
  })

  it('verifies and detects tampering of the backup checksum', async () => {
    const data = {
      version: CURRENT_BACKUP_VERSION,
      exportedAt: '2026-12-15T00:00:00Z',
      sessions: [],
      tags: [],
      settings: { languageHints: ['zh'] },
    } as unknown as BackupData
    const checksum = await computeBackupChecksum(data)
    const signed = { ...data, checksum }

    expect(await verifyBackupChecksum(signed)).toBe('valid')
    expect(await verifyBackupChecksum({ ...signed, checksum: 'bad' })).toBe('invalid')
    expect(await verifyBackupChecksum({ ...data, checksum: undefined })).toBe('missing')
  })

  it('preserves AI post-process and cloud backup settings fields on import', () => {
    const upgraded = upgradeBackupData({
      version: CURRENT_BACKUP_VERSION,
      exportedAt: '2026-12-15T00:00:00Z',
      sessions: [],
      tags: [],
      settings: {
        languageHints: ['zh'],
        aiPostProcess: {
          enabled: true,
          provider: 'openai-compatible',
          baseUrl: 'http://127.0.0.1:11434/v1',
          model: 'legacy-model',
          availableModels: ['qwen3', 'llama3'],
          selectedModels: ['qwen3'],
          defaultModel: 'qwen3',
          modelAssignment: { summary: 'qwen3' },
          correctionMode: 'review',
          preferCorrectedText: 'corrected',
          enableStreaming: true,
        },
        cloudBackup: {
          enabled: true,
          provider: 's3',
          autoBackupOnComplete: true,
          s3: {
            endpoint: 'https://s3.example.com',
            region: 'us-east-1',
            bucket: 'backup',
            prefix: 'delive/',
            accessKeyId: 'key-id',
            secretAccessKey: 'secret',
            forcePathStyle: true,
          },
        },
      } as never,
    })

    expect(upgraded.settings.aiPostProcess).toEqual(expect.objectContaining({
      availableModels: ['qwen3', 'llama3'],
      selectedModels: ['qwen3'],
      defaultModel: 'qwen3',
      modelAssignment: { summary: 'qwen3' },
      correctionMode: 'review',
      preferCorrectedText: 'corrected',
      enableStreaming: true,
    }))
    expect(upgraded.settings.cloudBackup?.s3).toEqual(expect.objectContaining({
      endpoint: 'https://s3.example.com',
      bucket: 'backup',
      prefix: 'delive/',
      accessKeyId: 'key-id',
      forcePathStyle: true,
    }))
    expect(upgraded.settings.cloudBackup?.autoBackupOnComplete).toBe(true)
  })
})
