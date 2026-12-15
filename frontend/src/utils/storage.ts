export {
  addSession,
  deleteSession,
  getSessions,
  saveSessions,
  updateSession,
} from './sessionStorage'

export {
  getSettings,
  getTags,
  getTopics,
  initStorage,
  saveSettings,
  saveTags,
  saveTopics,
} from './settingsStorage'

export {
  encryptApiKeyForStorage,
  migrateApiKeysToSafeStorage,
  resolveApiKeysFromSafeStorage,
  SAFE_STORAGE_PLACEHOLDER,
} from './secretStorage'

export {
  CURRENT_BACKUP_SCHEMA_VERSION,
  CURRENT_BACKUP_VERSION,
  buildBackupData,
  computeBackupChecksum,
  exportAllData,
  getBackupValidationErrors,
  importDataMerge,
  importDataOverwrite,
  type BackupData,
  upgradeBackupData,
  validateBackupData,
  verifyBackupChecksum,
} from './backupStorage'

export {
  exportToTxt,
  buildSessionMarkdown,
  exportToDocx,
  exportToJson,
  exportToMarkdown,
  formatDate,
  formatTime,
  generateId,
} from './storageUtils'
