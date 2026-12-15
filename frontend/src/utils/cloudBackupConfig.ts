import type { CloudBackupConfig } from '../types'
import type { CloudBackupIpcConfig } from '../../../shared/electronApi'

export function buildCloudBackupIpcConfig(config: CloudBackupConfig): CloudBackupIpcConfig {
  return {
    provider: config.provider || 's3',
    s3: config.s3 ? {
      endpoint: config.s3.endpoint || '',
      region: config.s3.region || 'us-east-1',
      bucket: config.s3.bucket || '',
      prefix: config.s3.prefix || '',
      accessKeyId: config.s3.accessKeyId || '',
      secretAccessKey: config.s3.secretAccessKey || '',
      forcePathStyle: config.s3.forcePathStyle ?? true,
    } : undefined,
    webdav: config.webdav ? {
      url: config.webdav.url || '',
      username: config.webdav.username || '',
      password: config.webdav.password || '',
      basePath: config.webdav.basePath || '',
    } : undefined,
  }
}
