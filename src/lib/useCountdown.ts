import { useCallback, useEffect, useState } from 'react'

/**
 * Contagem regressiva em segundos (ex.: esperar para pedir outro código). `remaining` é 0 quando não há
 * contagem; `start(segundos)` começa (ou recomeça) a contar.
 */
export function useCountdown(initialSeconds = 0) {
  const [until, setUntil] = useState<number | null>(() =>
    initialSeconds > 0 ? Date.now() + initialSeconds * 1000 : null,
  )
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (until === null) return
    const timer = setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= until) setUntil(null)
    }, 1000)
    return () => clearInterval(timer)
  }, [until])

  const start = useCallback((seconds: number) => {
    const current = Date.now()
    setNow(current)
    setUntil(seconds > 0 ? current + seconds * 1000 : null)
  }, [])

  const remaining = until === null ? 0 : Math.max(0, Math.ceil((until - now) / 1000))
  return { remaining, start }
}
