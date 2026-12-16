import { session as electronSession, type Session } from 'electron'
import { readSafeStorageValue } from './safeStorageStore'
import { SAFE_STORAGE_PLACEHOLDER, resolveCredentialSecretKey } from '../shared/credentialHeaderPolicy'

let aiBaseUrl = ''

export function setAiCredentialBaseUrl(baseUrl: string): void {
  aiBaseUrl = baseUrl.trim()
}

/**
 * Replaces vault placeholders in outbound request headers with their real
 * secrets. Secrets are only resolved for allowlisted provider hosts or the
 * configured AI base URL, so renderer XSS cannot redirect a placeholder to an
 * attacker-controlled origin.
 */
export function registerCredentialHeaderProxy(targetSession: Session = electronSession.defaultSession): void {
  targetSession.webRequest.onBeforeSendHeaders(
    { urls: ['http://*/*', 'https://*/*'] },
    (details, callback) => {
      const requestHeaders = { ...details.requestHeaders }
      for (const [name, value] of Object.entries(requestHeaders)) {
        if (typeof value !== 'string' || !value.includes(SAFE_STORAGE_PLACEHOLDER)) continue
        const secretKey = resolveCredentialSecretKey(details.url, aiBaseUrl, name)
        if (!secretKey) continue
        const secret = readSafeStorageValue(secretKey)
        if (!secret) continue
        requestHeaders[name] = value.split(SAFE_STORAGE_PLACEHOLDER).join(secret)
      }
      callback({ requestHeaders })
    },
  )
}
