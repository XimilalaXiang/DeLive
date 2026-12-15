export const MAX_RUNTIME_ARCHIVE_ENTRIES = 200
export const MAX_RUNTIME_ARCHIVE_ENTRY_BYTES = 256 * 1024 * 1024
export const MAX_RUNTIME_ARCHIVE_TOTAL_BYTES = 512 * 1024 * 1024

export interface RuntimeArchiveEntryInfo {
  entryName: string
  isDirectory: boolean
  size: number
  fileAttr: number
}

export function isSafeRuntimeArchiveEntryName(entryName: string): boolean {
  const normalized = entryName.replace(/\\/g, '/')
  if (!normalized || normalized.includes('\0')) return false
  if (normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized)) return false
  return normalized.split('/').every((segment) => segment !== '..')
}

export function validateRuntimeArchiveEntries(entries: RuntimeArchiveEntryInfo[]): string | null {
  if (entries.length > MAX_RUNTIME_ARCHIVE_ENTRIES) {
    return `压缩包条目过多 (${entries.length} > ${MAX_RUNTIME_ARCHIVE_ENTRIES})`
  }

  let total = 0
  for (const entry of entries) {
    if (!isSafeRuntimeArchiveEntryName(entry.entryName)) {
      return `非法压缩包路径: ${entry.entryName}`
    }
    if (entry.isDirectory) continue
    if ((entry.fileAttr & 0o170000) === 0o120000) {
      return `压缩包包含符号链接: ${entry.entryName}`
    }
    if (!Number.isFinite(entry.size) || entry.size < 0 || entry.size > MAX_RUNTIME_ARCHIVE_ENTRY_BYTES) {
      return `压缩包条目过大: ${entry.entryName}`
    }
    total += entry.size
    if (total > MAX_RUNTIME_ARCHIVE_TOTAL_BYTES) {
      return '压缩包解压总大小超过上限'
    }
  }
  return null
}
