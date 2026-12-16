export const SAFE_STORAGE_PLACEHOLDER = '{{SAFE_STORAGE}}'
export const AI_SECRET_STORAGE_KEY = 'provider_secret_ai_postprocess'

/** Providers whose keys are left in the renderer vault placeholder and injected by the main proxy. */
export const VAULT_PROVIDER_IDS = new Set([
  'elevenlabs',
  'mistral',
  'gladia',
  'deepgram',
  'assemblyai',
  'cloudflare',
  'siliconflow',
  'groq',
  'sixtydb',
  'soniox',
  'volc',
])

const PROVIDER_HOST_SECRET_KEYS: Record<string, string> = {
  'api.elevenlabs.io': 'provider_secret_elevenlabs',
  'api.mistral.ai': 'provider_secret_mistral',
  'api.gladia.io': 'provider_secret_gladia',
  'api.deepgram.com': 'provider_secret_deepgram',
  'api.assemblyai.com': 'provider_secret_assemblyai',
  'api.cloudflare.com': 'provider_secret_cloudflare_apiToken',
  'api.siliconflow.cn': 'provider_secret_siliconflow',
  'api.groq.com': 'provider_secret_groq',
  'api.60db.ai': 'provider_secret_sixtydb',
  'api.soniox.com': 'provider_secret_soniox',
}

const PROVIDER_HOST_HEADER_SECRET_KEYS: Record<string, Record<string, string>> = {
  'openspeech.bytedance.com': {
    'x-api-app-key': 'provider_secret_volc_appKey',
    'x-api-access-key': 'provider_secret_volc_accessKey',
  },
}

/**
 * Only the configured AI endpoint may receive the vault placeholder's real
 * value. This keeps a renderer XSS from redirecting the placeholder to an
 * attacker-controlled origin.
 */
export function isVaultManagedSafeStorageKey(key: string): boolean {
  if (key === AI_SECRET_STORAGE_KEY || key === 'provider_secret_legacy_apiKey') return true
  if (key === 'provider_secret_cloud_backup_s3' || key === 'provider_secret_cloud_backup_webdav') return true
  for (const vendorId of VAULT_PROVIDER_IDS) {
    if (key === `provider_secret_${vendorId}` || key.startsWith(`provider_secret_${vendorId}_`)) return true
  }
  return false
}

export function resolveCredentialSecretKey(
  urlString: string,
  aiBaseUrl: string,
  headerName?: string,
): string | null {
  const base = aiBaseUrl.trim()
  try {
    const requestUrl = new URL(urlString)
    const hostname = requestUrl.hostname.toLowerCase()
    const headerRules = PROVIDER_HOST_HEADER_SECRET_KEYS[hostname]
    if (headerRules) {
      if (!headerName) return null
      return headerRules[headerName.toLowerCase()] ?? null
    }
    const providerSecretKey = PROVIDER_HOST_SECRET_KEYS[hostname]
    if (providerSecretKey) return providerSecretKey
    if (!base) return null
    const baseUrl = new URL(base)
    const basePath = baseUrl.pathname.endsWith('/') ? baseUrl.pathname : `${baseUrl.pathname}/`
    const requestPath = requestUrl.pathname
    const underBasePath = requestPath === baseUrl.pathname
      || requestPath === `${baseUrl.pathname}/`
      || requestPath.startsWith(basePath)
    if (requestUrl.origin === baseUrl.origin && underBasePath) return AI_SECRET_STORAGE_KEY
  } catch {
    return null
  }
  return null
}
