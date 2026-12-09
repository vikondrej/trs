import { useLocation, useNavigate } from 'react-router-dom'

/** Kulaté tlačítko vpravo dole – vždy o krok zpět. */
export default function BackFab({ onClick }: { onClick?: () => void }) {
  const nav = useNavigate()
  const loc = useLocation()
  const back = () => {
    if (onClick) return onClick()
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) return nav(-1)
    // otevřeno přímo – jdi o úroveň výš
    const parts = loc.pathname.split('/').filter(Boolean)
    parts.pop()
    if (parts[0] === 'rostlina' && parts.length === 1) parts.pop()
    nav('/' + parts.join('/'))
  }
  return (
    <button className="backfab" onClick={back} aria-label="Zpět">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
        <path d="M16 8 8 16M14.5 16H8V9.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  )
}

const ROOTS = ['/', '/zahony', '/moodboardy', '/projekty', '/nastaveni']

/** Tlačítko zpět pro všechny podstránky (Knihovna si řídí vlastní). */
export function RouteBackFab() {
  const loc = useLocation()
  if (ROOTS.includes(loc.pathname)) return null
  // plánovač má vlastní tlačítko zpět v hlavičce
  if (/^\/zahony\/[^/]+$/.test(loc.pathname)) return null
  return <BackFab />
}
