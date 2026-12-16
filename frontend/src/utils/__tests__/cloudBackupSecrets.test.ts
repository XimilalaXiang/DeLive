import { describe, expect, it, vi } from 'vitest'
import {
  CLOUD_BACKUP_S3_SECRET_KEY,
  CLOUD_BACKUP_WEBDAV_SECRET_KEY,
  resolveCloudBackupSecrets,
} from '../../../../shared/cloudBackupSecrets'

describe('cloud backup vault secrets', () => {
  it('replaces placeholders with main-process secrets without mutating input', () => {
    const config = {
      provider: 's3' as const,
      s3: {
        endpoint: 'https://s3.example.com',
        region: 'us-east-1',
        bucket: 'bucket',
        prefix: '',
        accessKeyId: 'id',
        secretAccessKey: '{{SAFE_STORAGE}}',
      },
      webdav: {
        url: 'https://dav.example.com',
        username: 'u',
        password: '{{SAFE_STORAGE}}',
        basePath: '',
      },
    }
    const readSecret = vi.fn((key: string) => {
      if (key === CLOUD_BACKUP_S3_SECRET_KEY) return 's3-real-secret'
      if (key === CLOUD_BACKUP_WEBDAV_SECRET_KEY) return 'dav-real-password'
      return null
    })
    const resolved = resolveCloudBackupSecrets(config, readSecret)
    expect(resolved.s3?.secretAccessKey).toBe('s3-real-secret')
    expect(resolved.webdav?.password).toBe('dav-real-password')
    expect(config.s3.secretAccessKey).toBe('{{SAFE_STORAGE}}')
    expect(config.webdav.password).toBe('{{SAFE_STORAGE}}')
  })

  it('leaves inline credentials untouched for test flows', () => {
    const readSecret = vi.fn(() => null)
    const resolved = resolveCloudBackupSecrets({
      provider: 's3',
      s3: {
        endpoint: 'https://s3.example.com',
        region: 'us-east-1',
        bucket: 'bucket',
        prefix: '',
        accessKeyId: 'id',
        secretAccessKey: 'inline-secret',
      },
    }, readSecret)
    expect(resolved.s3?.secretAccessKey).toBe('inline-secret')
    expect(readSecret).not.toHaveBeenCalled()
  })
})
