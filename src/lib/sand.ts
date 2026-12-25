import { OUTLINE, profileAt } from './vessel'

/**
 * Draws the t, the sand inside it and the heap underneath on one canvas.
 *
 * The clock never depends on this file. Each frame asks `sample()` how much
 * sand should be where, and the drawing catches up. The level in the t is an
 * exact share of its area, so half the time left is half the sand left.
 */

export interface Layer {
  /** Share of the t's capacity this layer takes. */
  amount: number
  /** Index into the theme's sand colours. */
  color: number
}

export interface SandSample {
  /** Bottom layer first. */
  layers: Layer[]
  /** 0 to 1: how much of a full t lies on the floor. */
  spilled: number
}

export interface SandModel {
  mode: 'timer' | 'stopwatch'
  /** Changing this swaps the scene at once instead of animating towards it. */
  key: string
  sample: () => SandSample
  /** Sand is moving: out of the t for a timer, into it for a stopwatch. */
  flowing: boolean
  /** Resting angle in radians. */
  tilt: number
  /** Goes up by one for every full turn the t should make. */
  flips: number
  shaking: boolean
  /** Shows the grip for setting the level by hand. */
  grip: string | null
  still: boolean
}

export interface SandTheme {
  sands: string[]
  glass: string
  line: string
}

interface Grain {
  x: number
  y: number
  vx: number
  vy: number
  shade: number
  color: number
  /**
   * Rising grains fly back into the t; falling ones join the heap. The stream
   * only thickens the flow, so a long timer visibly runs between its few grains.
   */
  kind: 'fall' | 'stream' | 'rise' | 'pour'
}

const SHADES = 4
const MAX_IN_AIR = 420

function parse(color: string): [number, number, number] {
  const n = parseInt(color.trim().slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}

/** Four neighbouring tones of one colour, so sand reads as grains and not as paint. */
function shadesOf(color: string): string[] {
  const rgb = parse(color)
  return [0, 0.16, -0.14, 0.07].map((k) => {
    const mix = rgb.map((c) => Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k)))
    return `rgb(${mix.join(',')})`
  })
}

export class SandStage {
  private ctx: CanvasRenderingContext2D
  private w = 0
  private h = 0
  private dpr = 1
  private cell = 4
  /** How high up a stopwatch's sand comes into view. */
  private pourTop = 0
  private cx = 0
  private cy = 0
  private scale = 10
  private model: SandModel | null = null
  private shades: string[][] = []
  private patterns: (CanvasPattern | null)[] = []
  private theme: SandTheme = { sands: ['#c22e00'], glass: '#ffd578', line: '#3b1a00' }

  private angle = 0
  private spin = 0
  private shown: Layer[] = []
  private grains: Grain[] = []
  /** The heap: a stack of grain colours for every column of the floor. */
  private heap: number[][] = []
  private heapCount = 0
  private falling = 0
  private pourDebt = 0
  private shakeAt = 0
  private frame = 0
  private nap = 0
  private last = 0

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!
  }

  /** `vessel` is where the t goes, relative to the canvas. */
  layout(width: number, height: number, vessel: { x: number; y: number; width: number; height: number }) {
    if (width < 1 || height < 1) return
    this.dpr = Math.min(2, window.devicePixelRatio || 1)
    this.canvas.width = Math.round(width * this.dpr)
    this.canvas.height = Math.round(height * this.dpr)
    // On a narrow screen the controls sit above the t, and sand should not fall over them.
    const stacked = vessel.width > width * 0.8
    this.pourTop = stacked ? vessel.y - 6 : 0
    const cell = stacked ? 3 : 4
    const cellChanged = cell !== this.cell
    this.cell = cell
    if (cellChanged && this.shades.length) this.setTheme(this.theme)
    const floorChanged = Math.ceil(width / this.cell) !== this.heap.length || height !== this.h
    this.w = width
    this.h = height
    this.scale = Math.min(vessel.height / 36, vessel.width / 27)
    this.cx = vessel.x + vessel.width / 2
    this.cy = vessel.y + vessel.height / 2
    if (floorChanged) {
      this.heap = Array.from({ length: Math.ceil(width / this.cell) }, () => [])
      this.heapCount = 0
      this.grains = []
      this.falling = 0
      this.settleNow()
    }
    this.wake()
  }

  setTheme(theme: SandTheme) {
    this.theme = theme
    this.shades = theme.sands.map(shadesOf)
    this.patterns = this.shades.map((tones) => {
      const n = 64
      const tile = document.createElement('canvas')
      tile.width = tile.height = n * this.cell
      const c = tile.getContext('2d')!
      for (let x = 0; x < n; x++)
        for (let y = 0; y < n; y++) {
          c.fillStyle = tones[Math.floor(Math.random() * SHADES)]
          c.fillRect(x * this.cell, y * this.cell, this.cell, this.cell)
        }
      return this.ctx.createPattern(tile, 'repeat')
    })
    this.wake()
  }

  set(model: SandModel) {
    const before = this.model
    this.model = model
    if (!before || before.key !== model.key || model.still) {
      this.angle = model.tilt
      this.spin = 0
      this.shown = model.sample().layers.map((l) => ({ ...l }))
      this.grains = []
      this.falling = 0
      this.settleNow()
    } else if (model.flips !== before.flips) {
      this.angle -= Math.PI * 2 * (model.flips - before.flips)
    }
    this.wake()
  }

  destroy() {
    cancelAnimationFrame(this.frame)
    window.clearTimeout(this.nap)
    this.model = null
  }

  /** Turns a pointer position into the share of the t that lies below it. */
  fractionAt(y: number): number {
    return profileAt(0).fractionAt((y - this.cy) / this.scale)
  }

  // ---- heap -------------------------------------------------------------

  /** Grains in the heap when a full t has run out, sized to fit under the t. */
  private capacity(): number {
    const gap = this.h - (this.cy + 17.5 * this.scale)
    const rows = Math.max(12, (gap * 0.92) / this.cell)
    return Math.min(rows * rows * 2, this.heap.length * rows * 0.7)
  }

  private outlet(): { x: number; y: number } {
    const p = profileAt(this.angle)
    return { x: this.cx + p.bottomX * this.scale, y: this.cy + p.bottom * this.scale + this.scale * 0.9 }
  }

  private drop(column: number, color: number) {
    const heap = this.heap
    let c = Math.max(0, Math.min(heap.length - 1, column))
    // Roll downhill until the slope is gentle enough to rest on.
    for (let i = 0; i < 400; i++) {
      const here = heap[c].length
      const l = c > 1 ? heap[c - 2].length : Infinity
      const r = c < heap.length - 2 ? heap[c + 2].length : Infinity
      const goLeft = here - l >= 1
      const goRight = here - r >= 1
      if (goLeft && (!goRight || l < r || (l === r && Math.random() < 0.5))) c--
      else if (goRight) c++
      else break
    }
    heap[c].push(color * SHADES + Math.floor(Math.random() * SHADES))
    this.heapCount++
  }

  private lift(): { x: number; y: number; code: number } | null {
    let best = 0
    for (let c = 1; c < this.heap.length; c++) if (this.heap[c].length > this.heap[best].length) best = c
    const code = this.heap[best]?.pop()
    if (code === undefined) return null
    this.heapCount--
    return { x: (best + 0.5) * this.cell, y: this.h - this.heap[best].length * this.cell, code }
  }

  /** Puts the heap at its right size at once. */
  private settleNow() {
    if (!this.model || !this.heap.length) return
    const target = Math.round(this.model.sample().spilled * this.capacity())
    if (target < this.heapCount) {
      for (const column of this.heap) column.length = 0
      this.heapCount = 0
    }
    const c = Math.round(this.outlet().x / this.cell)
    while (this.heapCount < target) this.drop(c + Math.floor(Math.random() * 3 - 1), 0)
  }

  // ---- animation --------------------------------------------------------

  private wake() {
    window.clearTimeout(this.nap)
    this.nap = 0
    if (!this.frame) {
      this.last = 0
      this.frame = requestAnimationFrame(this.tick)
    }
  }

  private tick = (now: number) => {
    this.frame = 0
    if (!this.model || !this.w) return
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016
    this.last = now
    const busy = this.step(dt, now)
    this.draw(now)
    if (busy) this.frame = requestAnimationFrame(this.tick)
    // Nothing in the air: look again now and then rather than sixty times a second.
    else if (this.model.flowing) this.nap = window.setTimeout(() => this.wake(), this.model.still ? 1000 : 80)
  }

  private step(dt: number, now: number): boolean {
    const m = this.model!
    const want = m.sample()

    if (m.still) {
      this.shown = want.layers
      this.angle = m.tilt
      this.settleNow()
      return false
    }

    // The t swings towards its resting angle like something with weight in it.
    const steps = 4
    for (let i = 0; i < steps; i++) {
      this.spin += ((m.tilt - this.angle) * 70 - this.spin * 11) * (dt / steps)
      this.angle += this.spin * (dt / steps)
    }
    const swinging = Math.abs(m.tilt - this.angle) > 0.002 || Math.abs(this.spin) > 0.01
    if (!swinging) {
      this.angle = m.tilt
      this.spin = 0
    }

    // Levels ease towards their true amount, so presets pour in and out.
    const ease = 1 - Math.exp(-dt * 9)
    let moving = false
    const next: Layer[] = []
    for (let i = 0; i < Math.max(want.layers.length, this.shown.length); i++) {
      const target = want.layers[i]?.amount ?? 0
      const from = this.shown[i]?.amount ?? 0
      let amount = from + (target - from) * ease
      if (Math.abs(target - amount) < 0.0004) amount = target
      else moving = true
      if (amount > 0 || i < want.layers.length) next.push({ amount, color: (want.layers[i] ?? this.shown[i]).color })
    }
    this.shown = next

    // No sand falls out while a timer is still being turned the right way up.
    if (!(swinging && m.mode === 'timer' && want.spilled * this.capacity() > this.heapCount)) this.heapStep(want, m)
    if (m.mode === 'stopwatch' && m.flowing) {
      this.pourDebt += dt * 90
      while (this.pourDebt > 1) {
        this.pourDebt--
        this.grains.push({
          x: this.cx - this.scale + (Math.random() - 0.5) * this.scale * 1.6,
          y: this.pourTop - Math.random() * 12,
          vx: 0,
          vy: 260,
          shade: Math.floor(Math.random() * SHADES),
          color: want.layers[want.layers.length - 1]?.color ?? 0,
          kind: 'pour'
        })
      }
    }
    if (m.mode === 'timer' && m.flowing && !swinging) {
      const out = this.outlet()
      this.pourDebt += dt * 75
      while (this.pourDebt > 1) {
        this.pourDebt--
        this.grains.push(this.leaving(out, 'stream'))
      }
    }
    this.fly(dt)
    if (m.shaking && !this.shakeAt) this.shakeAt = now
    if (!m.shaking) this.shakeAt = 0
    return swinging || moving || this.grains.length > 0 || m.shaking
  }

  private leaving(out: { x: number; y: number }, kind: 'fall' | 'stream'): Grain {
    return {
      x: out.x + (Math.random() - 0.5) * this.scale * 0.9,
      y: out.y,
      vx: (Math.random() - 0.5) * 26,
      vy: 60 + Math.random() * 80,
      shade: Math.floor(Math.random() * SHADES),
      color: 0,
      kind
    }
  }

  private heapStep(want: SandSample, m: SandModel) {
    const target = Math.round(want.spilled * this.capacity())
    let missing = target - this.heapCount - this.falling
    const out = this.outlet()
    // Far behind, for example after the tab was asleep: most of it is already down.
    if (missing > MAX_IN_AIR) {
      const c = Math.round(out.x / this.cell)
      for (; missing > 40; missing--) this.drop(c + Math.floor(Math.random() * 3 - 1), 0)
    }
    for (let i = 0; i < Math.min(missing, 14); i++) {
      this.falling++
      this.grains.push(this.leaving(out, 'fall'))
    }
    if (missing < 0) {
      const n = Math.min(-missing, Math.max(4, Math.ceil(this.heapCount / 14)))
      for (let i = 0; i < n; i++) {
        const g = this.lift()
        if (!g) break
        if (this.grains.length < MAX_IN_AIR && m.mode === 'timer')
          this.grains.push({
            x: g.x,
            y: g.y,
            vx: (Math.random() - 0.5) * 240,
            vy: -200 - Math.random() * 300,
            shade: g.code % SHADES,
            color: 0,
            kind: 'rise'
          })
      }
    }
  }

  private fly(dt: number) {
    const total = this.shown.reduce((s, l) => s + l.amount, 0)
    const surface = this.cy + profileAt(this.angle).levelFor(total) * this.scale
    this.grains = this.grains.filter((g) => {
      if (g.kind === 'rise') {
        const dx = this.cx - g.x
        const dy = this.cy - g.y
        const d = Math.hypot(dx, dy) || 1
        g.vx += ((dx / d) * 1100 - g.vx) * dt * 5
        g.vy += ((dy / d) * 1100 - g.vy) * dt * 5
        g.x += g.vx * dt
        g.y += g.vy * dt
        return d > this.scale * 5
      }
      g.vy += 1500 * dt
      g.x += g.vx * dt
      g.y += g.vy * dt
      if (g.kind === 'pour') return g.y < surface
      const c = Math.max(0, Math.min(this.heap.length - 1, Math.floor(g.x / this.cell)))
      if (g.y < this.h - this.heap[c].length * this.cell) return true
      if (g.kind === 'stream') return false
      this.falling--
      this.drop(c, g.color)
      return false
    })
  }

  // ---- drawing ----------------------------------------------------------

  private trace(open: boolean) {
    const c = this.ctx
    c.beginPath()
    OUTLINE.forEach(([x, y], i) => (i ? c.lineTo(x * this.scale, y * this.scale) : c.moveTo(x * this.scale, y * this.scale)))
    if (!open) c.closePath()
  }

  private draw(now: number) {
    const m = this.model!
    const c = this.ctx
    const s = this.scale
    const cell = this.cell
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    c.clearRect(0, 0, this.w, this.h)

    // Pouring grains go behind the front of the glass.
    this.drawGrains()

    const shake = m.shaking && !m.still ? Math.sin(now / 28) * 0.09 * Math.max(0, Math.sin(now / 260)) : 0
    const angle = this.angle + shake
    const p = profileAt(angle)

    c.save()
    c.translate(this.cx, this.cy)
    c.rotate(angle)
    this.trace(false)
    c.fillStyle = this.theme.glass
    c.fill()
    c.clip()
    c.rotate(-angle)

    let total = this.shown.reduce((sum, l) => sum + l.amount, 0)
    const lean = Math.max(-0.5, Math.min(0.5, -this.spin * 0.06))
    for (let i = this.shown.length - 1; i >= 0; i--) {
      const layer = this.shown[i]
      if (total > 0.0005) {
        const y = p.levelFor(total) * s
        const top = i === this.shown.length - 1
        // A dip where sand is leaving, a mound where it is landing.
        const dip = top && m.flowing ? (m.mode === 'timer' ? 1 : -1) * Math.min(1.2, (p.bottom - p.levelFor(total)) * 0.3) * s : 0
        c.beginPath()
        c.moveTo(-20 * s, 20 * s)
        for (let x = -20; x <= 20; x += 0.5) {
          const near = Math.exp(-(((x + 1) / 2.6) ** 2))
          c.lineTo(x * s, y + lean * x * s + near * dip + Math.sin(x * 2.3 + i) * 0.12 * s)
        }
        c.lineTo(20 * s, 20 * s)
        c.fillStyle = this.patterns[layer.color % this.patterns.length] ?? this.theme.sands[0]
        c.fill()
      }
      total -= layer.amount
    }
    c.restore()

    // Grains already inside an open t fall in front of the glass.
    if (m.mode === 'stopwatch') this.drawGrains()

    c.save()
    c.translate(this.cx, this.cy)
    c.rotate(angle)
    c.strokeStyle = this.theme.line
    c.fillStyle = this.theme.line
    c.lineWidth = Math.max(4, s * 0.85)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    if (m.mode === 'timer') {
      const spout = profileAt(0)
      c.beginPath()
      c.roundRect((spout.bottomX - 1.5) * s, (spout.bottom - 0.3) * s, 3 * s, 1.5 * s, 0.4 * s)
      c.fill()
    }
    this.trace(m.mode === 'stopwatch')
    c.stroke()
    c.restore()

    if (m.grip !== null) this.drawGrip(this.cy + p.levelFor(this.shown[0]?.amount ?? 0) * s, m.grip)

    this.heap.forEach((column, x) => {
      column.forEach((code, y) => {
        c.fillStyle = this.shades[Math.floor(code / SHADES)][code % SHADES]
        c.fillRect(x * cell, this.h - (y + 1) * cell, cell, cell)
      })
    })
  }

  private drawGrains() {
    const c = this.ctx
    for (const g of this.grains) {
      c.fillStyle = (this.shades[g.color % this.shades.length] ?? this.shades[0])[g.shade]
      c.fillRect(g.x - this.cell / 2, g.y - this.cell / 2, this.cell, this.cell)
    }
  }

  private drawGrip(y: number, label: string) {
    const c = this.ctx
    const s = this.scale
    const right = this.cx + 14.5 * s
    c.strokeStyle = this.theme.line
    c.fillStyle = this.theme.line
    c.lineWidth = Math.max(3, s * 0.3)
    c.beginPath()
    c.moveTo(this.cx - 4 * s, y)
    c.lineTo(right, y)
    c.stroke()
    c.beginPath()
    c.arc(right, y, Math.max(13, s * 1.35), 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = this.theme.glass
    c.lineWidth = 2.5
    c.lineJoin = c.lineCap = 'round'
    for (const d of [-1, 1]) {
      c.beginPath()
      c.moveTo(right - 4, y + d * 3)
      c.lineTo(right, y + d * 7)
      c.lineTo(right + 4, y + d * 3)
      c.stroke()
    }
    if (label) {
      c.font = `800 ${Math.max(15, s * 1.5)}px Anybody, sans-serif`
      c.textAlign = 'center'
      c.textBaseline = 'top'
      c.fillStyle = this.theme.line
      c.fillText(label, right, y + Math.max(13, s * 1.35) + 8)
    }
  }
}
