import { useEffect, useState } from 'react'

/** useState, který přežije odchod na detail a návrat zpět (sessionStorage). */
export function useSessionState<T>(name: string, init: T, keep = true) {
  const key = 'cat:' + name
  const [v, setV] = useState<T>(() => {
    const raw = sessionStorage.getItem(key)
    if (raw == null || !keep) return init
    try {
      return JSON.parse(raw) as T
    } catch {
      return init
    }
  })
  useEffect(() => {
    sessionStorage.setItem(key, JSON.stringify(v))
  }, [key, v])
  return [v, setV] as const
}
