/**
 * Runtime binaries are executed locally, so only the official whisper.cpp
 * GitHub release hosts are accepted. GitHub's release download redirects to
 * *.githubusercontent.com, which is also allowed.
 */
export function isAllowedRuntimeDownloadUrl(urlString: string): boolean {
  try {
    const url = new URL(urlString)
    if (url.protocol !== 'https:') return false
    const host = url.hostname.toLowerCase()
    if (host === 'github.com') {
      return url.pathname.startsWith('/ggml-org/whisper.cpp/')
    }
    return host.endsWith('.githubusercontent.com')
  } catch {
    return false
  }
}

/** Accepts "sha256:<hex>" or bare hex and returns lowercase hex, or null. */
export function normalizeSha256Hex(value: string | null | undefined): string | null {
  if (!value) return null
  const normalized = value.trim().toLowerCase().replace(/^sha256:/, '')
  return /^[a-f0-9]{64}$/.test(normalized) ? normalized : null
}
