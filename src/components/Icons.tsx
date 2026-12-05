// Minimalistické ikony spodní lišty (čárové, barva podle textu).
const base = {
  width: 26,
  height: 26,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

/** Knihovna: geometrická květina ze čtyř kruhů, jako logo. */
export const IconLibrary = () => (
  <svg {...base}>
    <circle cx="12" cy="7.5" r="4" />
    <circle cx="16.5" cy="12" r="4" />
    <circle cx="12" cy="16.5" r="4" />
    <circle cx="7.5" cy="12" r="4" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
  </svg>
)

/** Plánovač: záhon s rozmístěnými skupinami rostlin. */
export const IconPlanner = () => (
  <svg {...base}>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <circle cx="8.5" cy="10" r="2.5" />
    <circle cx="15" cy="9.5" r="1.8" />
    <circle cx="13" cy="14.8" r="2.2" />
  </svg>
)

/** Nastavení: dva posuvníky. */
export const IconSettings = () => (
  <svg {...base}>
    <path d="M4 8h2.7M11.3 8H20M4 16h8.7M17.3 16H20" />
    <circle cx="9" cy="8" r="2.3" />
    <circle cx="15" cy="16" r="2.3" />
  </svg>
)
