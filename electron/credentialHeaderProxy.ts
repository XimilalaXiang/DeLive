import { session as electronSession, type Session } from 'electron'
import { readSafeStorageValue } from './safeStorageStore'
import { SAFE_STORAGE_PLACEHOLDER, resolveCredentialSecretKey } from '../shared/credentialHeaderPolicy'

let aiBaseUrl = ''

export function setAiCredentialBaseUrl(baseUrl: string): void {
  aiBaseUrl = baseUrl.trim()
}


/**
 * Replaces vault placeholders in outbound request headers with their real
 * secrets. Only the configured AI endpoint receives the AI key, so a renderer
 * XSS cannot point the placeholder at an attacker-controlled origin.
 */
export function registerCredentialHeaderProxy(targetSession: Session = electronSession.defaultSession): void {
  targetSession.webRequest.onBeforeSendHeaders(
    { urls: ['http://*/*', 'https://*/*'] },
    (details, callback) => {
      const secretKey = resolveCredentialSecretKey(details.url, aiBaseUrl)
      if (!secretKey) {
        callback({ requestHeaders: details.requestHeaders })
        return
      }
      const secret = readSafeStorageValue(secretKey)
      if (!secret) {
        callback({ requestHeaders: details.requestHeaders })
        return
      }
      const requestHeaders = { ...details.requestHeaders }
      for (const [name, value] of Object.entries(requestHeaders)) {
        if (typeof value === 'string' && value.includes(SAFE_STORAGE_PLACEHOLDER)) {
          requestHeaders[name] = value.split(SAFE_STORAGE_PLACEHOLDER).join(secret)
        }
      }
      callback({ requestHeaders })
    },
  )
}
