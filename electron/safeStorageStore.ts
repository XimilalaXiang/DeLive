import { app, safeStorage } from 'electron'
import fs from 'fs'
import path from 'path'

const SAFE_STORE_DIR = 'safe-store'
const SAFE_PREFIX = 'ss_'

function getSafeStorePath(): string {
  return path.join(app.getPath('userData'), SAFE_STORE_DIR)
}

function ensureSafeStoreDir(): void {
  const dir = getSafeStorePath()
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
}

function keyFilePath(key: string): string {
  const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '_')
  return path.join(getSafeStorePath(), `${SAFE_PREFIX}${safeKey}`)
}

export function isSafeStorageEncryptionAvailable(): boolean {
  return safeStorage.isEncryptionAvailable()
}

export function readSafeStorageValue(key: string): string | null {
  if (!safeStorage.isEncryptionAvailable()) return null
  const filePath = keyFilePath(key)
  if (!fs.existsSync(filePath)) return null
  try {
    return safeStorage.decryptString(fs.readFileSync(filePath))
  } catch (error) {
    console.error('[SafeStorage] Failed to decrypt:', error)
    return null
  }
}

export function writeSafeStorageValue(key: string, value: string): boolean {
  if (!safeStorage.isEncryptionAvailable()) {
    console.warn('[SafeStorage] Encryption not available, storing in plaintext fallback')
    return false
  }
  try {
    ensureSafeStoreDir()
    fs.writeFileSync(keyFilePath(key), safeStorage.encryptString(value))
    return true
  } catch (error) {
    console.error('[SafeStorage] Failed to encrypt and store:', error)
    return false
  }
}

export function deleteSafeStorageValue(key: string): boolean {
  try {
    const filePath = keyFilePath(key)
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    return true
  } catch (error) {
    console.error('[SafeStorage] Failed to delete:', error)
    return false
  }
}

export function getSafeStorageBackend(): string {
  try {
    const candidate = safeStorage as typeof safeStorage & { getSelectedStorageBackend?: () => string }
    return typeof candidate.getSelectedStorageBackend === 'function'
      ? candidate.getSelectedStorageBackend()
      : 'unknown'
  } catch {
    return 'unknown'
  }
}
