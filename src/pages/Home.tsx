import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, Plus, RotateCw, Trash2, X } from 'lucide-react'
import SandCanvas from '../components/SandCanvas'
import DurationInput from '../components/DurationInput'
import { MiniT } from '../components/Mark'
import AdSlot from '../components/AdSlot'
import About from '../components/About'
import { useTimers } from '../hooks/useTimers'
import { useSettings } from '../hooks/useSettings'
import { useSpaceKey } from '../hooks/useSpaceKey'
import { BUILT_IN_PRESETS } from '../lib/presets'
import { durationForPour, pourFor } from '../lib/vessel'
import { formatClock, formatWords, msToParts, partsToMs } from '../lib/time'
import type { SandModel, SandStage } from '../lib/sand'
import type { TimerItem } from '../types'

const ON_ITS_SIDE = Math.PI / 2

const clockTime = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

/** The timer worth looking at first when the page opens. */
function firstChoice(timers: TimerItem[]): string | null {
  const rank = { completed: 0, running: 1, paused: 2, idle: 3 }
  const best = [...timers].sort((a, b) => rank[a.status] - rank[b.status] || (a.endAt ?? 0) - (b.endAt ?? 0))[0]
  return best && best.status !== 'idle' ? best.id : null
}

export default function Home() {
  const t = useTimers()
  const { reduceMotion, resolvedTheme } = useSettings()
  const [selectedId, setSelectedId] = useState<string | null>(() => firstChoice(t.timers))
  const [parts, setParts] = useState({ h: 0, m: 5, s: 0 })
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [flips, setFlips] = useState(0)
  const [dragging, setDragging] = useState(false)
  const vessel = useRef<HTMLDivElement>(null)
  const sand = useRef<SandStage | null>(null)

  const timer = t.timers.find((x) => x.id === selectedId) ?? null
  const status = timer?.status ?? 'draft'
  const draftMs = partsToMs(parts.h, parts.m, parts.s)
  const presets = [...BUILT_IN_PRESETS, ...t.presets]

  // A timer that runs out comes to the front, unless something is being typed.
  const seenDone = useRef(new Set(t.timers.filter((x) => x.status === 'completed').map((x) => x.id)))
  useEffect(() => {
    for (const x of t.timers) {
      if (x.status !== 'completed') seenDone.current.delete(x.id)
      else if (!seenDone.current.has(x.id)) {
        seenDone.current.add(x.id)
        if (document.activeElement?.tagName !== 'INPUT') setSelectedId(x.id)
      }
    }
  }, [t.timers])

  function pour(ms: number) {
    setParts(msToParts(ms))
    setError('')
  }

  function start() {
    if (draftMs <= 0) {
      setError('Pour in some time first.')
      return
    }
    const id = t.createTimer(name || 'Timer', draftMs)
    t.startTimer(id)
    setName('')
    setError('')
    setSelectedId(id)
  }

  function savePreset() {
    if (draftMs <= 0) setError('Pour in some time first.')
    else if (!presets.some((p) => p.ms === draftMs && (!name || p.label === name))) t.savePreset(name || formatWords(draftMs), draftMs)
  }

  function flip(id: string) {
    setFlips((n) => n + 1)
    t.restartTimer(id)
  }

  function remove(id: string) {
    t.removeTimer(id)
    if (id === selectedId) setSelectedId(null)
  }

  useSpaceKey(() => {
    if (!timer) start()
    else if (timer.status === 'running') t.pauseTimer(timer.id)
    else if (timer.status === 'completed') t.dismissCompleted(timer.id)
    else t.startTimer(timer.id)
  })

  function dragTo(clientY: number) {
    const stage = sand.current
    const box = vessel.current?.parentElement?.getBoundingClientRect()
    if (stage && box) pour(durationForPour(stage.fractionAt(clientY - box.top)))
  }

  const model = useMemo<SandModel>(() => {
    const full = pourFor(timer ? timer.durationMs : draftMs)
    return {
      mode: 'timer',
      key: timer?.id ?? 'draft',
      sample: () => {
        const left = timer ? (timer.endAt !== null ? Math.max(0, timer.endAt - Date.now()) : timer.remainingMs) / timer.durationMs : 1
        return { layers: [{ amount: full * left, color: 0 }], spilled: full * (1 - left) }
      },
      flowing: status === 'running',
      tilt: status === 'paused' ? ON_ITS_SIDE : 0,
      flips,
      shaking: status === 'completed',
      grip: timer ? null : dragging ? '' : 'Drag',
      still: reduceMotion
    }
  }, [timer, draftMs, status, flips, dragging, reduceMotion])

  const remaining = timer ? t.getRemaining(timer) : draftMs

  return (
    <>
      <section className="stage" data-state={status}>
        <SandCanvas model={model} vessel={vessel} themeKey={`${resolvedTheme}-${status === 'completed'}`} stageRef={sand} />
        <div
          ref={vessel}
          className="vessel"
          data-pour={timer ? undefined : ''}
          onPointerDown={(e) => {
            if (timer) return
            e.currentTarget.setPointerCapture(e.pointerId)
            setDragging(true)
            dragTo(e.clientY)
          }}
          onPointerMove={(e) => dragging && dragTo(e.clientY)}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
        />

        <div className="desk">
          <h1>Tempo</h1>
          {timer ? (
            <>
              <NameField key={timer.id} timer={timer} onRename={(n) => t.renameTimer(timer.id, n)} />
              <p className="digits reading" role="timer" aria-label={`${formatClock(remaining)} left`}>
                {formatClock(remaining, { forceHours: timer.durationMs >= 3_600_000 })}
              </p>
              <p className="say" role="status">
                {status === 'running' && timer.endAt !== null && <>The last grain falls at {clockTime(timer.endAt)}.</>}
                {status === 'paused' && 'On its side, so the sand waits.'}
                {status === 'idle' && 'Full and ready to go.'}
                {status === 'completed' && <strong>Time’s up. Every grain is out.</strong>}
              </p>
              <div className="row">
                {status === 'completed' ? (
                  <button type="button" className="primary" onClick={() => t.dismissCompleted(timer.id)}>
                    Stop alert
                  </button>
                ) : (
                  <button
                    type="button"
                    className="primary"
                    onClick={() => (status === 'running' ? t.pauseTimer(timer.id) : t.startTimer(timer.id))}
                  >
                    {status === 'running' ? <Pause /> : <Play />}
                    {status === 'running' ? 'Pause' : status === 'paused' ? 'Resume' : 'Start'}
                  </button>
                )}
                <button type="button" onClick={() => flip(timer.id)}>
                  <RotateCw /> Flip to restart
                </button>
                {(status === 'running' || status === 'paused') && (
                  <button type="button" onClick={() => t.resetTimer(timer.id)}>
                    Reset
                  </button>
                )}
              </div>
              <div className="row small">
                {status !== 'idle' &&
                  [1, 5].map((min) => (
                    <button type="button" key={min} onClick={() => t.addTime(timer.id, min * 60_000)}>
                      <Plus /> {min} min
                    </button>
                  ))}
                <button type="button" onClick={() => remove(timer.id)}>
                  <Trash2 /> Delete
                </button>
              </div>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                start()
              }}
            >
              <input
                className="name"
                aria-label="Timer name, optional"
                placeholder="What is it for? Pasta, focus, tea"
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <DurationInput value={parts} onChange={(p) => (setParts(p), setError(''))} onEnter={start} />
              <div className="presets" role="group" aria-label="Presets">
                {presets.map((p) => (
                  <span key={p.id}>
                    <button type="button" aria-pressed={p.ms === draftMs} onClick={() => pour(p.ms)}>
                      {p.label}
                    </button>
                    {!p.id.startsWith('builtin-') && (
                      <button type="button" className="drop" aria-label={`Remove preset ${p.label}`} onClick={() => t.removePreset(p.id)}>
                        <X />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <div className="row">
                <button type="submit" className="primary">
                  <Play /> Start
                </button>
                <button type="button" onClick={savePreset}>
                  Save as preset
                </button>
              </div>
              <p className="say" role="alert">
                {error}
              </p>
            </form>
          )}
        </div>
      </section>

      <section className="shelf" aria-label="Your timers">
        <button type="button" className="new" aria-pressed={!timer} onClick={() => setSelectedId(null)}>
          <Plus /> New timer
        </button>
        {t.timers.length === 0 && <p>Run as many as you like. Each one stands here with its own sand.</p>}
        <ul>
          {t.timers.map((x) => {
            const left = t.getRemaining(x)
            return (
              <li key={x.id} data-state={x.status}>
                <button type="button" aria-pressed={x.id === selectedId} onClick={() => setSelectedId(x.id)}>
                  <MiniT amount={(pourFor(x.durationMs) * left) / x.durationMs} tilt={x.status === 'paused' ? 90 : 0} />
                  <span>
                    <b>{formatClock(left)}</b>
                    <small>{x.name || 'Timer'}</small>
                  </span>
                </button>
                {x.status === 'completed' && x.id !== selectedId && (
                  <button type="button" className="stop" onClick={() => t.dismissCompleted(x.id)}>
                    Stop
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <About />
      <AdSlot placement="Timer, below the fold" />
    </>
  )
}

function NameField({ timer, onRename }: { timer: TimerItem; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState(timer.name)
  return (
    <input
      className="name"
      aria-label="Timer name"
      maxLength={60}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const next = draft.trim() || 'Timer'
        setDraft(next)
        onRename(next)
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  )
}
