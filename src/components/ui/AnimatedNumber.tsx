import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

interface Props {
  value: number
  format(value: number): string
  className?: string
}

/** Eases between values; the exact final value is always exposed in `data-value` and the text. */
export function AnimatedNumber({ value, format, className }: Props) {
  const reduce = useReducedMotion()
  const mv = useMotionValue(value)
  const [shown, setShown] = useState(value)
  const first = useRef(true)

  useMotionValueEvent(mv, 'change', (v) => setShown(Math.round(v)))
  useEffect(() => {
    if (first.current || reduce) {
      first.current = false
      mv.set(value)
      setShown(value)
      return
    }
    const controls = animate(mv, value, { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] })
    return () => controls.stop()
  }, [value, reduce, mv])

  return (
    <span className={className} data-value={value} aria-label={format(value)}>
      <span aria-hidden="true">{format(shown)}</span>
    </span>
  )
}
