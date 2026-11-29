import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

export function AnimatedNumber({ value, className = '' }) {
  const shouldReduceMotion = useReducedMotion()
  const target = Number(value) || 0
  const [shown, setShown] = useState(shouldReduceMotion ? target : 0)

  useEffect(() => {
    if (shouldReduceMotion) {
      setShown(target)
      return undefined
    }
    const startVal = shown
    const started = performance.now()
    let rafId
    const frame = now => {
      const progress = Math.min(1, (now - started) / 600)
      const eased = 1 - Math.pow(1 - progress, 3)
      setShown(Math.round(startVal + (target - startVal) * eased))
      if (progress < 1) rafId = requestAnimationFrame(frame)
    }
    rafId = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(rafId)
  }, [target, shouldReduceMotion])

  return <span className={`tabular-nums ${className}`}>{shown}</span>
}
