import { useId } from 'react'
import { PIVOT, T_PATH, profileAt } from '../lib/vessel'

/** The Timefusionsidk logo in the page's own colours. */
export function Brand({ size = 36 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="13" />
      <path d={T_PATH} />
    </svg>
  )
}

/** A small t holding sand. The sand stays level whichever way the t is turned. */
export function MiniT({ amount = 0, tilt = 0, layers }: { amount?: number; tilt?: number; layers?: number[] }) {
  const id = useId()
  const profile = profileAt((tilt * Math.PI) / 180)
  const turn = `rotate(${tilt} ${PIVOT.x} ${PIVOT.y})`
  // Each layer is drawn from its own surface down to the bottom, tallest first.
  let height = 0
  const fills = (layers ?? [amount]).map((part, color) => ({ part, color, y: PIVOT.y + profile.levelFor((height += part)) })).reverse()
  return (
    <svg className="mini-t" viewBox="5 7 40 40" aria-hidden="true">
      <clipPath id={id}>
        <path d={T_PATH} transform={turn} />
      </clipPath>
      <path d={T_PATH} transform={turn} className="mini-glass" />
      <g clipPath={`url(#${id})`}>
        {fills.map(({ part, color, y }) => part > 0 && <rect key={color} x="0" y={y} width="50" height="50" style={{ fill: `var(--s${color})` }} />)}
      </g>
      <path d={T_PATH} transform={turn} className="mini-line" />
    </svg>
  )
}
