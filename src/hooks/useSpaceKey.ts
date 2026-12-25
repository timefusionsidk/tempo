import { useEffect, useRef } from 'react'

const isTyping = (el: HTMLElement | null) => !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)

/**
 * Space starts and stops the clock from anywhere on the page. Other
 * single-letter shortcuts can be passed along with it.
 */
export function useSpaceKey(onSpace: () => void, letters: Record<string, () => void> = {}) {
  const latest = useRef({ onSpace, letters })
  latest.current = { onSpace, letters }

  useEffect(() => {
    let swallow = false
    // Someone tabbing through the page expects Space to press the button they
    // are on. After a click, the button only still has focus by accident.
    let tabbing = false
    const pointer = () => (tabbing = false)
    const down = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (e.key === 'Tab') tabbing = true
      if (isTyping(el) || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Space') {
        if (tabbing && el?.closest('button, a, summary')) return
        e.preventDefault()
        swallow = true
        if (!e.repeat) latest.current.onSpace()
      } else if (!e.repeat) latest.current.letters[e.key.toLowerCase()]?.()
    }
    // A button that was clicked keeps focus and would fire again on key up.
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space' && swallow) e.preventDefault()
      swallow = false
    }
    window.addEventListener('pointerdown', pointer)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('pointerdown', pointer)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])
}
