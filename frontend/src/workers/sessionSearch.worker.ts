import { filterSessionSearchEntries, type SessionSearchEntry } from '../utils/sessionSearch'

type WorkerRequest =
  | { type: 'index'; entries: SessionSearchEntry[] }
  | { type: 'search'; id: number; query: string }

let entries: SessionSearchEntry[] = []

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const message = event.data
  if (message.type === 'index') {
    entries = message.entries
    return
  }
  if (message.type === 'search') {
    self.postMessage({
      type: 'results',
      id: message.id,
      query: message.query,
      ids: filterSessionSearchEntries(entries, message.query),
    })
  }
}
