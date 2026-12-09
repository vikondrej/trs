import { useEffect, useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const KEY = 'scroll:'
const keyOf = (l: { pathname: string; search: string }) => KEY + l.pathname + l.search

/** Pamatuje si pozici stránky; při návratu zpět se vrátí tam, kde člověk skončil. */
export default function ScrollMemory() {
  const loc = useLocation()
  const navType = useNavigationType()

  useEffect(() => {
    const k = keyOf(loc)
    let t: ReturnType<typeof setTimeout> | undefined
    const save = () => {
      clearTimeout(t)
      t = setTimeout(() => sessionStorage.setItem(k, String(Math.round(window.scrollY))), 80)
    }
    window.addEventListener('scroll', save, { passive: true })
    return () => {
      clearTimeout(t)
      window.removeEventListener('scroll', save)
    }
  }, [loc])

  useLayoutEffect(() => {
    if (navType !== 'POP') return
    const y = Number(sessionStorage.getItem(keyOf(loc)) || 0)
    if (!y) return
    // obsah (např. knihovna z databáze) se načítá a dorovnává chvíli – pozici držíme, dokud se stránka neustálí
    // nebo dokud člověk sám nezačne posouvat
    let frames = 0
    let settled = 0
    let raf = 0
    let stop = false
    const quit = () => (stop = true)
    const evs = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const
    evs.forEach((e) => window.addEventListener(e, quit, { passive: true }))
    const tick = () => {
      if (stop || frames++ > 180) return
      const max = document.documentElement.scrollHeight - window.innerHeight
      if (max >= y) {
        if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y)
        if (++settled > 40) return
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      cancelAnimationFrame(raf)
      evs.forEach((e) => window.removeEventListener(e, quit))
    }
  }, [loc, navType])

  return null
}
