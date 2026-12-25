import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Settings, SoundId, ThemePreference } from '../types'
import { readJSON, writeJSON, STORAGE_KEYS, clearAllTempoData } from '../lib/storage'

const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  sound: 'chime',
  volume: 0.7,
  reducedMotion: false,
  notificationsRequested: false
}

interface SettingsContextValue {
  settings: Settings
  setTheme: (theme: ThemePreference) => void
  setSound: (sound: SoundId) => void
  setVolume: (volume: number) => void
  setReducedMotion: (value: boolean) => void
  markNotificationsRequested: () => void
  resolvedTheme: 'light' | 'dark'
  /** On when either the device or Tempo's own setting asks for less motion. */
  reduceMotion: boolean
  clearData: () => void
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

function usePrefersDark() {
  const [prefersDark, setPrefersDark] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  )
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = (e: MediaQueryListEvent) => setPrefersDark(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])
  return prefersDark
}

function usePrefersReducedMotionOS() {
  const [prefers, setPrefers] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handler = (e: MediaQueryListEvent) => setPrefers(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])
  return prefers
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => readJSON(STORAGE_KEYS.settings, DEFAULT_SETTINGS))
  const prefersDarkOS = usePrefersDark()
  const prefersReducedMotionOS = usePrefersReducedMotionOS()

  useEffect(() => {
    writeJSON(STORAGE_KEYS.settings, settings)
  }, [settings])

  const resolvedTheme: 'light' | 'dark' =
    settings.theme === 'system' ? (prefersDarkOS ? 'dark' : 'light') : settings.theme

  // Set while rendering, not after: the sand reads its colours as soon as it mounts.
  document.documentElement.classList.toggle('dark', resolvedTheme === 'dark')

  const reduceMotion = settings.reducedMotion || prefersReducedMotionOS
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion)
  }, [reduceMotion])

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      setTheme: (theme) => setSettings((s) => ({ ...s, theme })),
      setSound: (sound) => setSettings((s) => ({ ...s, sound })),
      setVolume: (volume) => setSettings((s) => ({ ...s, volume: Math.max(0, Math.min(1, volume)) })),
      setReducedMotion: (reducedMotion) => setSettings((s) => ({ ...s, reducedMotion })),
      markNotificationsRequested: () => setSettings((s) => ({ ...s, notificationsRequested: true })),
      resolvedTheme,
      reduceMotion,
      clearData: () => {
        clearAllTempoData()
        setSettings(DEFAULT_SETTINGS)
      }
    }),
    [settings, resolvedTheme, reduceMotion]
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider')
  return ctx
}
