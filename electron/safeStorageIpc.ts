import type { IpcMain } from 'electron'
import { assertTrustedSender } from './ipcSecurity'
import { isAllowedSafeStorageKey } from '../shared/safeStorageKeys'
import { isVaultManagedSafeStorageKey } from '../shared/credentialHeaderPolicy'
import {
  deleteSafeStorageValue,
  getSafeStorageBackend,
  isSafeStorageEncryptionAvailable,
  readSafeStorageValue,
  writeSafeStorageValue,
} from './safeStorageStore'

export function registerSafeStorageIpc(ipcMain: IpcMain): void {
  ipcMain.handle('safe-storage-set', (event, key: string, value: string) => {
    assertTrustedSender(event, 'safe-storage-set')
    if (!isAllowedSafeStorageKey(key)) throw new Error('Invalid safe storage key')
    return writeSafeStorageValue(key, value)
  })

  ipcMain.handle('safe-storage-get', (event, key: string) => {
    assertTrustedSender(event, 'safe-storage-get')
    if (!isAllowedSafeStorageKey(key) || isVaultManagedSafeStorageKey(key)) return null
    return readSafeStorageValue(key)
  })

  ipcMain.handle('safe-storage-delete', (event, key: string) => {
    assertTrustedSender(event, 'safe-storage-delete')
    if (!isAllowedSafeStorageKey(key)) return false
    return deleteSafeStorageValue(key)
  })

  ipcMain.handle('safe-storage-available', (event) => {
    assertTrustedSender(event, 'safe-storage-available')
    return isSafeStorageEncryptionAvailable()
  })

  ipcMain.handle('safe-storage-backend', (event) => {
    assertTrustedSender(event, 'safe-storage-backend')
    return getSafeStorageBackend()
  })
}
