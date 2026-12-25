import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Download, Flag, Pause, Play } from 'lucide-react'
import SandCanvas from '../components/SandCanvas'
import AdSlot from '../components/AdSlot'
import { useStopwatch } from '../hooks/useStopwatch'
import { useSettings } from '../hooks/useSettings'
import { useSpaceKey } from '../hooks/useSpaceKey'
import { copyToClipboard, downloadTextFile, lapsToCsv, lapsToText } from '../lib/csv'
import { formatClock, formatWords } from '../lib/time'
import type { Layer, SandModel } from '../lib/sand'

const COLORS = 5
const TIP_MS = 1300

/** A full t starts out as one minute and doubles each time it would overflow. */
function capacityFor(ms: number): number {
  let full = 60_000
  while (ms > full) full *= 2
  return full
}

export default function StopwatchPage() {
  const { data, elapsedMs, start, pause, reset, lap } = useStopwatch()
  const { reduceMotion, resolvedTheme } = useSettings()
  const [asking, setAsking] = useState(false)
  const [tipping, setTipping] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const vessel = useRef<HTMLDivElement>(null)

  const running = data.status === 'running'
  const used = data.status !== 'idle' || data.accumulatedMs > 0
  const full = capacityFor(elapsedMs)

  const { fastest, slowest, longest } = useMemo(() => {
    const times = data.laps.map((l) => l.lapMs)
    const worth = times.length >= 3 && Math.min(...times) !== Math.max(...times)
    return {
      fastest: worth ? times.indexOf(Math.min(...times)) : -1,
      slowest: worth ? times.indexOf(Math.max(...times)) : -1,
      longest: Math.max(1, ...times)
    }
  }, [data.laps])

  function tipOut() {
    const amount = elapsedMs / full
    setAsking(false)
    reset()
    if (!reduceMotion) setTipping(amount)
  }

  useEffect(() => {
    if (tipping === null) return
    const id = window.setTimeout(() => setTipping(null), TIP_MS)
    return () => window.clearTimeout(id)
  }, [tipping])

  function askReset() {
    if (running || !used) return
    if (data.laps.length > 0) setAsking(true)
    else tipOut()
  }

  function toggle() {
    setAsking(false)
    setTipping(null)
    if (running) pause()
    else start()
  }

  useSpaceKey(toggle, { l: () => running && lap(), r: askReset })

  const model = useMemo<SandModel>(
    () => ({
      mode: 'stopwatch',
      key: 'stopwatch',
      sample: () => {
        if (tipping !== null) return { layers: [], spilled: tipping }
        const elapsed = data.accumulatedMs + (data.startAt !== null ? Date.now() - data.startAt : 0)
        const cap = capacityFor(elapsed)
        const layers: Layer[] = data.laps.map((l, i) => ({ amount: l.lapMs / cap, color: i % COLORS }))
        const rest = elapsed - (data.laps[data.laps.length - 1]?.totalMs ?? 0)
        layers.push({ amount: Math.max(0, rest) / cap, color: data.laps.length % COLORS })
        return { layers, spilled: 0 }
      },
      flowing: running,
      tilt: tipping !== null ? Math.PI : 0,
      flips: 0,
      shaking: false,
      grip: null,
      still: reduceMotion
    }),
    [data, running, tipping, reduceMotion]
  )

  const hours = elapsedMs >= 3_600_000
  const [whole, hundredths] = formatClock(elapsedMs, { showCentis: true }).split('.')

  return (
    <>
      <section className="stage" data-state={data.status}>
        <SandCanvas model={model} vessel={vessel} themeKey={resolvedTheme} />
        <div ref={vessel} className="vessel" />

        <div className="desk">
          <h1>Stopwatch</h1>
          <p className={`digits reading${hours ? ' long' : ''}`} role="timer" aria-label={formatClock(elapsedMs)}>
            {whole}
            <small>.{hundredths}</small>
          </p>
          <p className="say" role="status">
            {running || used ? `Filled to the top is ${formatWords(full)}.` : 'Sand pours in from the top. Every lap gets its own colour.'}
          </p>
          <div className="row">
            <button type="button" className="primary" onClick={toggle}>
              {running ? <Pause /> : <Play />}
              {running ? 'Pause' : used ? 'Resume' : 'Start'}
            </button>
            <button type="button" onClick={lap} disabled={!running}>
              <Flag /> Lap
            </button>
            <button type="button" onClick={askReset} disabled={running || !used}>
              Reset
            </button>
          </div>
          {asking && (
            <div className="ask" role="alertdialog" aria-label="Confirm reset">
              <p>
                Clear this session and its {data.laps.length} lap{data.laps.length === 1 ? '' : 's'}?
              </p>
              <div className="row small">
                <button type="button" className="primary" autoFocus onClick={tipOut}>
                  Clear session
                </button>
                <button type="button" onClick={() => setAsking(false)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
          <p className="keys">
            <kbd>Space</kbd> start or pause <kbd>L</kbd> lap <kbd>R</kbd> reset
          </p>
        </div>
      </section>

      <section className="shelf laps" aria-label="Laps">
        {data.laps.length === 0 ? (
          <p>Laps stack up here, each one in the colour of its sand.</p>
        ) : (
          <>
            <div className="lap-head">
              <h2>
                {data.laps.length} lap{data.laps.length === 1 ? '' : 's'}
              </h2>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyToClipboard(lapsToText(data.laps))
                  setCopied(ok)
                  if (ok) window.setTimeout(() => setCopied(false), 1800)
                }}
              >
                {copied ? <Check /> : <Copy />} {copied ? 'Copied' : 'Copy'}
              </button>
              <button type="button" onClick={() => downloadTextFile('tempo-laps.csv', lapsToCsv(data.laps))}>
                <Download /> CSV
              </button>
            </div>
            <ol reversed>
              {data.laps
                .map((l, i) => (
                  <li key={l.id}>
                    <b>{l.index}</b>
                    <span className="bar">
                      <i style={{ width: `${(l.lapMs / longest) * 100}%`, background: `var(--s${i % COLORS})` }} />
                    </span>
                    <span className="note">{i === fastest ? 'Fastest' : i === slowest ? 'Slowest' : ''}</span>
                    <span>{formatClock(l.lapMs, { showCentis: true })}</span>
                    <span className="total">{formatClock(l.totalMs, { showCentis: true })}</span>
                  </li>
                ))
                .reverse()}
            </ol>
          </>
        )}
      </section>
      <AdSlot placement="Stopwatch, below laps" />
    </>
  )
}
