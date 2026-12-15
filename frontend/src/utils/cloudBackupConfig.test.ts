import { describe, expect, it } from 'vitest'
import { buildCloudBackupIpcConfig } from './cloudBackupConfig'

describe('buildCloudBackupIpcConfig', () => {
  it('maps s3 and webdav settings to the IPC config shape', () => {
    expect(buildCloudBackupIpcConfig({
      provider: 's3',
      enabled: true,
      s3: { endpoint: 'e', region: '', bucket: 'b', prefix: 'p', accessKeyId: 'id', secretAccessKey: 'sec' },
    }).s3).toEqual(expect.objectContaining({ endpoint: 'e', region: 'us-east-1', bucket: 'b', forcePathStyle: true }))

    expect(buildCloudBackupIpcConfig({
      provider: 'webdav',
      webdav: { url: 'u', username: 'n', password: 'p', basePath: 'b' },
    }).webdav).toEqual({ url: 'u', username: 'n', password: 'p', basePath: 'b' })
  })
})
