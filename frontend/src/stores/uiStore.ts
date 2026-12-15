import { create } from 'zustand'
import {
  type Language,
  type Translations,
  getTranslations,
  getSavedLanguage,
  saveLanguage
} from '../i18n'
import { type ColorThemeId, defaultColorTheme, applyColorThemeToDOM } from '../themes'

type Theme = 'light' | 'dark' | 'system'
type ResolvedTheme = 'light' | 'dark'

const getSystemTheme = (): ResolvedTheme => {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return 'light'
}

const resolveTheme = (theme: Theme): ResolvedTheme =>
  theme === 'system' ? getSystemTheme() : theme

const getSavedTheme = (): Theme => {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('theme')
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved
    }
  }
  return 'system'
}

const applyTheme = (resolvedTheme: ResolvedTheme) => {
  if (typeof document !== 'undefined') {
    const root = document.documentElement
    if (resolvedTheme === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }
}

export type WorkspaceView = 'live' | 'review' | 'topics' | 'file' | 'settings'
export type SettingsGroup = 'provider' | 'appearance' | 'caption' | 'aiPostProcess' | 'openApi' | 'cloudBackup' | 'dataManagement' | 'about'

export interface UIState {
  language: Language
  t: Translations
  setLanguage: (lang: Language) => void

  theme: Theme
  resolvedTheme: ResolvedTheme
  colorTheme: ColorThemeId
  setTheme: (theme: Theme) => void
  setColorTheme: (colorTheme: ColorThemeId) => void
  initTheme: () => void

  currentView: WorkspaceView
  reviewSessionId: string | null
  settingsGroup: SettingsGroup
  setView: (view: WorkspaceView, reviewSessionId?: string | null) => void
  setSettingsGroup: (group: SettingsGroup) => void
  openReview: (sessionId: string) => void
  backToLive: () => void

  commandPaletteOpen: boolean
  setCommandPaletteOpen: (open: boolean) => void
}

/**
 * The window title comes from the page, not from the BrowserWindow option —
 * Electron follows the document title once the page loads. Keeping it in sync
 * here is what makes the title track the chosen language.
 */
function applyDocumentTitle(t: ReturnType<typeof getTranslations>): void {
  if (typeof document === 'undefined') return
  document.title = `${t.app.name} - ${t.app.subtitle}`
}

const DOCUMENT_LANG: Record<Language, string> = { zh: 'zh-CN', en: 'en', ko: 'ko' }

function applyDocumentLanguage(lang: Language): void {
  if (typeof document === 'undefined') return
  document.documentElement.lang = DOCUMENT_LANG[lang]
}

applyDocumentTitle(getTranslations(getSavedLanguage()))
applyDocumentLanguage(getSavedLanguage())

export const useUIStore = create<UIState>((set, get) => ({
  language: getSavedLanguage(),
  t: getTranslations(getSavedLanguage()),
  setLanguage: (lang) => {
    const t = getTranslations(lang)
    saveLanguage(lang)
    applyDocumentTitle(t)
    applyDocumentLanguage(lang)
    set({ language: lang, t })
    if (window.electronAPI?.langChange) {
      window.electronAPI.langChange(lang).catch(() => {})
    }
  },

  theme: 'system',
  resolvedTheme: 'light',
  colorTheme: defaultColorTheme,
  setTheme: (theme) => {
    const resolved = resolveTheme(theme)
    localStorage.setItem('theme', theme)
    applyTheme(resolved)
    applyColorThemeToDOM(get().colorTheme, resolved === 'dark')
    set({ theme, resolvedTheme: resolved })
  },
  setColorTheme: (colorTheme) => {
    localStorage.setItem('colorTheme', colorTheme)
    applyColorThemeToDOM(colorTheme, get().resolvedTheme === 'dark')
    set({ colorTheme })
  },
  currentView: 'live',
  reviewSessionId: null,
  settingsGroup: 'provider',
  setView: (view, reviewSessionId = null) => set({ currentView: view, reviewSessionId }),
  setSettingsGroup: (group) => set({ settingsGroup: group }),
  openReview: (sessionId) => set({ currentView: 'review', reviewSessionId: sessionId }),
  backToLive: () => set({ currentView: 'live', reviewSessionId: null }),

  commandPaletteOpen: false,
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),

  initTheme: () => {
    const savedTheme = getSavedTheme()
    const resolved = resolveTheme(savedTheme)
    const savedColor = (localStorage.getItem('colorTheme') as ColorThemeId) || defaultColorTheme
    applyTheme(resolved)
    applyColorThemeToDOM(savedColor, resolved === 'dark')
    set({ theme: savedTheme, resolvedTheme: resolved, colorTheme: savedColor })

    if (typeof window !== 'undefined' && window.matchMedia) {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
      mediaQuery.addEventListener('change', () => {
        const currentTheme = get().theme
        if (currentTheme === 'system') {
          const newResolved = getSystemTheme()
          applyTheme(newResolved)
          applyColorThemeToDOM(get().colorTheme, newResolved === 'dark')
          set({ resolvedTheme: newResolved })
        }
      })
    }
  },
}))
