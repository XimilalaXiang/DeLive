export const DEFAULT_FETCH_TIMEOUT_MS = 30_000

/**
 * Wrap fetch() with a default timeout while preserving a caller-supplied
 * AbortSignal. Without this, a stalled provider request can hang a recording
 * or a file transcription forever.
 */
export function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS,
): Promise<Response> {
  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  const signal = init.signal ? AbortSignal.any([init.signal, timeoutSignal]) : timeoutSignal
  return fetch(input, { ...init, signal })
}
