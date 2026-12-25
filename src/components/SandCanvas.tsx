import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { SandStage, type SandModel } from '../lib/sand'

interface SandCanvasProps {
  model: SandModel
  /** The element that marks where the t stands. */
  vessel: RefObject<HTMLElement>
  /** Changes whenever the stage takes on other colours. */
  themeKey: string
  stageRef?: RefObject<SandStage | null> & { current: SandStage | null }
}

export default function SandCanvas({ model, vessel, themeKey, stageRef }: SandCanvasProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<SandStage | null>(null)

  useLayoutEffect(() => {
    const el = canvas.current!
    const sand = new SandStage(el)
    stage.current = sand
    if (stageRef) stageRef.current = sand
    const measure = () => {
      const box = el.getBoundingClientRect()
      const v = vessel.current?.getBoundingClientRect()
      if (v) sand.layout(box.width, box.height, { x: v.left - box.left, y: v.top - box.top, width: v.width, height: v.height })
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    if (vessel.current) watch.observe(vessel.current)
    // The label on the grip is drawn text, so it has to wait for the font.
    document.fonts?.load('800 16px Anybody').then(measure)
    return () => {
      watch.disconnect()
      sand.destroy()
      if (stageRef) stageRef.current = null
    }
  }, [vessel, stageRef])

  useLayoutEffect(() => {
    const css = getComputedStyle(canvas.current!)
    stage.current?.setTheme({
      sands: [0, 1, 2, 3, 4].map((i) => css.getPropertyValue(`--s${i}`)),
      glass: css.getPropertyValue('--glass'),
      line: css.getPropertyValue('--line')
    })
  }, [themeKey])

  useEffect(() => stage.current?.set(model))

  return <canvas ref={canvas} className="sand" aria-hidden="true" />
}
