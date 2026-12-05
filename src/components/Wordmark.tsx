import { useLayoutEffect, useRef } from 'react'

/** Logo TRS s podtitulem „trvalky a stromy“ zarovnaným přesně na šířku nápisu TRS. */
export default function Wordmark() {
  const top = useRef<HTMLSpanElement>(null)
  const sub = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const fit = () => {
      const t = top.current
      const s = sub.current
      if (!t || !s) return
      const ls = parseFloat(getComputedStyle(t).letterSpacing) || 0
      const target = t.getBoundingClientRect().width - ls
      s.style.letterSpacing = '0px'
      s.style.marginRight = '0px'
      const d = (target - s.getBoundingClientRect().width) / ((s.textContent?.length ?? 1) - 1)
      s.style.letterSpacing = `${d}px`
      s.style.marginRight = `${-d}px`
    }
    fit()
    document.fonts?.ready.then(fit)
  }, [])

  return (
    <span className="wordmark" aria-label="TRS – trvalky a stromy">
      <span ref={top} className="wm-top">TRS</span>
      <span ref={sub} className="wm-sub">trvalky a stromy</span>
    </span>
  )
}
