import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildSessionWebhookPayload, dispatchSessionWebhook } from '../sessionWebhook'
import type { AppSettings, TranscriptSession } from '../../types'

const session = {
  id: 's1', title: 'Weekly Sync', date: '2026-03-09', time: '10:00',
  transcript: 'hello world',
} as unknown as TranscriptSession

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('session webhook', () => {
  it('builds a compact completion payload', () => {
    const payload = buildSessionWebhookPayload(session, '2026-12-15T00:00:00.000Z')
    expect(payload.event).toBe('session.completed')
    expect(payload.session.id).toBe('s1')
    expect(payload.session.transcript).toBe('hello world')
  })

  it('does not fetch when disabled', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(dispatchSessionWebhook(session, { webhook: { enabled: false, url: 'https://example.com' } } as AppSettings)).resolves.toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('posts when enabled', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    const ok = await dispatchSessionWebhook(session, { webhook: { enabled: true, url: 'https://example.com/hook' } } as AppSettings)
    expect(ok).toBe(true)
    expect(fetchMock).toHaveBeenCalledOnce()
  })
})
