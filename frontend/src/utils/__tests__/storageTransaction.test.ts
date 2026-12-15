import { describe, expect, it } from 'vitest'
import { createTransaction } from '../storageShared'

function createFakeDb() {
  const transaction = {
    oncomplete: null as null | (() => void),
    onerror: null as null | (() => void),
    onabort: null as null | (() => void),
    error: null as unknown,
    objectStore: () => ({}),
  }
  return {
    transaction,
    db: { transaction: () => transaction } as unknown as IDBDatabase,
  }
}

describe('createTransaction', () => {
  it('resolves only after the transaction commits', async () => {
    const { db, transaction } = createFakeDb()
    let settled = false
    const promise = createTransaction<string>(db, 'store', 'readwrite', (_store, resolve) => {
      resolve('saved')
    })
    void promise.then(() => { settled = true })

    await Promise.resolve()
    expect(settled).toBe(false)

    transaction.oncomplete?.()
    await expect(promise).resolves.toBe('saved')
    expect(settled).toBe(true)
  })

  it('rejects when the transaction aborts after request success', async () => {
    const { db, transaction } = createFakeDb()
    const promise = createTransaction<void>(db, 'store', 'readwrite', (_store, resolve) => {
      resolve()
    })

    transaction.error = new Error('quota exceeded')
    transaction.onabort?.()
    await expect(promise).rejects.toThrow('quota exceeded')
  })
})
