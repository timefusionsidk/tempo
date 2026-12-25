/**
 * The logo "t" as a container. Everything here is plain geometry on the
 * logo's own 48-unit grid: how high does a given amount of sand stand when
 * the t is held at a given angle?
 */

export const T_PATH = 'M20 10h8v10h9v7h-9v7q0 4 8 2v7q-16 4-16-9v-7h-7v-7h7z'

/** The point the t turns around. */
export const PIVOT = { x: 25, y: 27 }

type Point = [number, number]

function curve(from: Point, ctrl: Point, to: Point, steps = 14): Point[] {
  return Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps
    const u = 1 - t
    return [
      u * u * from[0] + 2 * u * t * ctrl[0] + t * t * to[0],
      u * u * from[1] + 2 * u * t * ctrl[1] + t * t * to[1]
    ]
  })
}

/** The outline as points relative to the pivot, starting at the top right of the stem. */
export const OUTLINE: Point[] = (
  [
    [28, 10], [28, 20], [37, 20], [37, 27], [28, 27], [28, 34],
    ...curve([28, 34], [28, 38], [36, 36]),
    [36, 43],
    ...curve([36, 43], [20, 47], [20, 34]),
    [20, 27], [13, 27], [13, 20], [20, 20], [20, 10]
  ] as Point[]
).map(([x, y]) => [x - PIVOT.x, y - PIVOT.y])

function inside(x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const [xi, yi] = OUTLINE[i]
    const [xj, yj] = OUTLINE[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

const samples: Point[] = []
for (let x = -13; x < 13; x += 0.25) for (let y = -18; y < 18; y += 0.25) if (inside(x, y)) samples.push([x, y])

export interface Profile {
  /** Lowest and highest points of the t at this angle, relative to the pivot (y points down). */
  bottom: number
  top: number
  /** Where the lowest point is, sideways. */
  bottomX: number
  /** Height of the surface when the t holds this fraction of sand. */
  levelFor: (fraction: number) => number
  /** The fraction of sand that would stand at this height. */
  fractionAt: (y: number) => number
}

const profiles = new Map<number, Profile>()

/** Measures the t at an angle. Angles are rounded to one degree and remembered. */
export function profileAt(radians: number): Profile {
  const deg = ((Math.round((radians * 180) / Math.PI) % 360) + 360) % 360
  const known = profiles.get(deg)
  if (known) return known

  const a = (deg * Math.PI) / 180
  const sin = Math.sin(a)
  const cos = Math.cos(a)
  let bottom = -Infinity
  let top = Infinity
  let bottomX = 0
  for (const [x, y] of OUTLINE) {
    const wy = x * sin + y * cos
    if (wy > bottom) {
      bottom = wy
      bottomX = x * cos - y * sin
    }
    if (wy < top) top = wy
  }

  // below[i] = share of the t's area lying lower than the i-th slice from the bottom.
  const slices = 240
  const step = (bottom - top) / slices
  const counts = new Array<number>(slices).fill(0)
  for (const [x, y] of samples) {
    const i = Math.floor((bottom - (x * sin + y * cos)) / step)
    counts[Math.max(0, Math.min(slices - 1, i))]++
  }
  const below = [0]
  for (const c of counts) below.push(below[below.length - 1] + c / samples.length)

  const profile: Profile = {
    bottom,
    top,
    bottomX,
    levelFor(fraction) {
      if (fraction <= 0) return bottom
      if (fraction >= 1) return top
      let lo = 0
      let hi = slices
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1
        if (below[mid] <= fraction) lo = mid
        else hi = mid
      }
      const span = below[hi] - below[lo] || 1
      return bottom - (lo + (fraction - below[lo]) / span) * step
    },
    fractionAt(y) {
      const pos = Math.max(0, Math.min(slices, (bottom - y) / step))
      const i = Math.min(slices - 1, Math.floor(pos))
      return below[i] + (below[i + 1] - below[i]) * (pos - i)
    }
  }
  profiles.set(deg, profile)
  return profile
}

/**
 * How full the t is poured for a given duration. Short times get more room
 * than long ones, so a one-minute egg and a three-hour roast are both easy
 * to set by hand. The t is full at three hours.
 */
const SCALE: Point[] = [[0, 0], [1, 0.26], [5, 0.48], [10, 0.57], [15, 0.64], [30, 0.77], [60, 0.89], [180, 1]]

export function pourFor(ms: number): number {
  const min = ms / 60_000
  if (min <= 0) return 0
  for (let i = 1; i < SCALE.length; i++) {
    const [m1, f1] = SCALE[i]
    const [m0, f0] = SCALE[i - 1]
    if (min <= m1) return f0 + ((f1 - f0) * (min - m0)) / (m1 - m0)
  }
  return 1
}

/** The other way round: the tidy duration that a hand-drawn level stands for. */
export function durationForPour(fraction: number): number {
  const f = Math.max(0, Math.min(1, fraction))
  let min = 180
  for (let i = 1; i < SCALE.length; i++) {
    const [m1, f1] = SCALE[i]
    const [m0, f0] = SCALE[i - 1]
    if (f <= f1) {
      min = m0 + ((m1 - m0) * (f - f0)) / (f1 - f0)
      break
    }
  }
  const s = min * 60
  const snap = s < 60 ? 5 : s < 600 ? 30 : s < 1800 ? 60 : s < 3600 ? 300 : 900
  return Math.max(5, Math.round(s / snap) * snap) * 1000
}
