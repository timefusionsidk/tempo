import { useState } from 'react'
import { Bell, Trash2, Sun, Moon, Monitor } from 'lucide-react'
import { useSettings } from '../hooks/useSettings'
import { useTimers } from '../hooks/useTimers'
import { useStopwatch } from '../hooks/useStopwatch'
import { getNotificationState, requestNotificationPermission } from '../lib/notifications'
import { playAlert, unlockAudio, SOUND_LABELS } from '../lib/sound'
import type { SoundId, ThemePreference } from '../types'

const SOUND_OPTIONS: SoundId[] = ['chime', 'bell', 'digital', 'soft', 'none']

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: React.ReactNode }[] = [
  { value: 'light', label: 'Light', icon: <Sun /> },
  { value: 'dark', label: 'Dark', icon: <Moon /> },
  { value: 'system', label: 'System', icon: <Monitor /> }
]

export default function Settings() {
  const { settings, setTheme, setSound, setVolume, setReducedMotion, markNotificationsRequested, clearData } = useSettings()
  const { clearAll } = useTimers()
  const { reset } = useStopwatch()
  const [notifState, setNotifState] = useState(getNotificationState())
  const [confirmingClear, setConfirmingClear] = useState(false)
  const [cleared, setCleared] = useState(false)

  async function handleEnableNotifications() {
    markNotificationsRequested()
    const result = await requestNotificationPermission()
    setNotifState(result)
  }

  function handlePreview(sound: SoundId) {
    unlockAudio()
    playAlert(sound, settings.volume)
  }

  function handleClear() {
    clearAll()
    reset()
    clearData()
    setConfirmingClear(false)
    setCleared(true)
    setTimeout(() => setCleared(false), 2500)
  }

  return (
    <div className="page settings">
      <h1>Settings</h1>
      <p className="lead">Kept on this device only.</p>

      <section>
        <h2>Colours</h2>
        <div className="row">
          {THEME_OPTIONS.map((opt) => (
            <button key={opt.value} type="button" onClick={() => setTheme(opt.value)} aria-pressed={settings.theme === opt.value}>
              {opt.icon} {opt.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>Alert sound</h2>
        <div className="row">
          {SOUND_OPTIONS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={settings.sound === id}
              onClick={() => {
                setSound(id)
                handlePreview(id)
              }}
            >
              {SOUND_LABELS[id]}
            </button>
          ))}
        </div>
        <p>Pick one to hear it.</p>
        <div className="volume">
          <label htmlFor="volume">Volume</label>
          <input
            id="volume"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            onPointerUp={() => handlePreview(settings.sound)}
          />
          <output htmlFor="volume">{Math.round(settings.volume * 100)}%</output>
        </div>
      </section>

      <section>
        <h2>Motion</h2>
        <label className="check">
          <input type="checkbox" checked={settings.reducedMotion} onChange={(e) => setReducedMotion(e.target.checked)} />
          <span>
            <strong>Keep the sand still.</strong> Levels still show the time, but no grains fly and the t does not swing. This is
            always on when your device asks for less motion.
          </span>
        </label>
      </section>

      <section>
        <h2>Notifications</h2>
        {notifState === 'unsupported' && <p>This browser does not support notifications.</p>}
        {notifState === 'granted' && <p>On. You get a notification when a timer runs out.</p>}
        {notifState === 'denied' && <p>Blocked. You can allow them for this site in your browser’s settings.</p>}
        {notifState === 'default' && (
          <>
            <p>Get a notification when a timer runs out, even while you are on another tab.</p>
            <button type="button" className="primary" onClick={handleEnableNotifications}>
              <Bell /> Turn on
            </button>
          </>
        )}
      </section>

      <section>
        <h2>Your data</h2>
        <p>Remove every timer, preset, stopwatch session and setting that Tempo has saved in this browser.</p>
        {confirmingClear ? (
          <div className="row">
            <button type="button" className="primary" onClick={handleClear}>
              Yes, clear everything
            </button>
            <button type="button" onClick={() => setConfirmingClear(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmingClear(true)}>
            <Trash2 /> Clear local data
          </button>
        )}
        <p role="status">{cleared && 'Done. Everything is cleared.'}</p>
      </section>
    </div>
  )
}
