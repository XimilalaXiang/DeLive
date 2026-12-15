import { afterEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_ERROR_EVENT, reportStorageError } from '../storageHealth'

afterEach(() => {
  delete (globalThis as { window?: unknown }).window
})

describe('reportStorageError', () => {
  it('dispatches a storage error event with details', () => {
    const dispatchEvent = vi.fn()
    ;(globalThis as { window?: unknown }).window = { dispatchEvent }
    reportStorageError('localStorage', new Error('quota exceeded'))

    expect(dispatchEvent).toHaveBeenCalledTimes(1)
    const event = dispatchEvent.mock.calls[0]?.[0] as CustomEvent
    expect(event.type).toBe(STORAGE_ERROR_EVENT)
    expect(event.detail).toEqual({ kind: 'localStorage', message: 'quota exceeded' })
  })
})
