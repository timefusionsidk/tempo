import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Hourglass, SlidersHorizontal, Watch } from 'lucide-react'
import { Brand } from './Mark'
import { useTimers } from '../hooks/useTimers'
import { useStopwatch } from '../hooks/useStopwatch'
import { formatClock } from '../lib/time'

const TITLES: Record<string, string> = {
  '/stopwatch': 'Stopwatch',
  '/how-it-works': 'How it works',
  '/faq': 'Questions',
  '/privacy': 'Privacy',
  '/terms': 'Terms',
  '/contact': 'Contact',
  '/settings': 'Settings'
}

export default function Layout() {
  const { pathname } = useLocation()
  const { timers, getRemaining } = useTimers()
  const { data: stopwatch } = useStopwatch()

  const done = timers.find((t) => t.status === 'completed')
  const next = timers.filter((t) => t.status === 'running').sort((a, b) => (a.endAt ?? 0) - (b.endAt ?? 0))[0]
  const onTimer = pathname === '/' || pathname === '/timer'

  // The tab itself shows the time, so a hidden tab can still be read.
  const page = TITLES[pathname]
  const title = done
    ? `Time’s up: ${done.name || 'Timer'}`
    : next
      ? `${formatClock(getRemaining(next))} ${next.name || 'Timer'}`
      : page
        ? `${page} | Tempo`
        : 'Tempo | A sand timer and stopwatch that just works'
  useEffect(() => {
    document.title = title
  }, [title])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <header>
        <a className="brand" href="https://timefusionsidk.com" aria-label="Timefusionsidk home">
          <Brand /> <span>timefusionsidk</span>
        </a>
        <nav aria-label="Main">
          <Link to="/" className={onTimer ? 'active' : ''} aria-current={onTimer ? 'page' : undefined}>
            <Hourglass /> Timer {(next || done) && <i className="live" aria-label="running" />}
          </Link>
          <NavLink to="/stopwatch">
            <Watch /> Stopwatch {stopwatch.status === 'running' && <i className="live" aria-label="running" />}
          </NavLink>
          <NavLink to="/settings" aria-label="Settings">
            <SlidersHorizontal />
          </NavLink>
        </nav>
      </header>

      <main id="main">
        <Outlet />
      </main>

      <footer>
        <a className="brand" href="https://timefusionsidk.com" aria-label="Timefusionsidk home">
          <Brand size={30} /> <span>timefusionsidk</span>
        </a>
        <nav aria-label="More">
          <Link to="/how-it-works">How it works</Link>
          <Link to="/faq">Questions</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/contact">Contact</Link>
        </nav>
      </footer>
    </>
  )
}
