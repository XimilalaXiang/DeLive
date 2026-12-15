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
