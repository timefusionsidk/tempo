/**
 * Browsers slow page timers in hidden tabs down to as little as once a
 * minute. A timer inside a worker is not held back in the same way, so the
 * alert goes off closer to the moment it should. Falls back to a plain
 * interval where workers are not available.
 */
export function startTicker(everyMs: number, onTick: () => void): () => void {
  let fallback = 0
  let worker: Worker | null = null
  const useInterval = () => {
    worker?.terminate()
    worker = null
    if (!fallback) fallback = window.setInterval(onTick, everyMs)
  }
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${everyMs})`], { type: 'text/javascript' }))
    worker = new Worker(url)
    URL.revokeObjectURL(url)
    worker.onmessage = onTick
    worker.onerror = useInterval
  } catch {
    useInterval()
  }
  return () => {
    worker?.terminate()
    window.clearInterval(fallback)
  }
}
