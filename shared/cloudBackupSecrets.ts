import type { CloudBackupIpcConfig } from './electronApi'
import { SAFE_STORAGE_PLACEHOLDER } from './credentialHeaderPolicy'

export const CLOUD_BACKUP_S3_SECRET_KEY = 'provider_secret_cloud_backup_s3'
export const CLOUD_BACKUP_WEBDAV_SECRET_KEY = 'provider_secret_cloud_backup_webdav'

export function resolveCloudBackupSecrets(
  config: CloudBackupIpcConfig,
  readSecret: (key: string) => string | null,
): CloudBackupIpcConfig {
  const resolved: CloudBackupIpcConfig = {
    ...config,
    s3: config.s3 ? { ...config.s3 } : undefined,
    webdav: config.webdav ? { ...config.webdav } : undefined,
  }
  if (resolved.s3?.secretAccessKey === SAFE_STORAGE_PLACEHOLDER) {
    resolved.s3.secretAccessKey = readSecret(CLOUD_BACKUP_S3_SECRET_KEY) ?? ''
  }
  if (resolved.webdav?.password === SAFE_STORAGE_PLACEHOLDER) {
    resolved.webdav.password = readSecret(CLOUD_BACKUP_WEBDAV_SECRET_KEY) ?? ''
  }
  return resolved
}
