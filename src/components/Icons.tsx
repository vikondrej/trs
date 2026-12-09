// Ikony spodní lišty (plné tvary, barva podle textu).
const base = { width: 24, height: 24, viewBox: '0 0 24 24', 'aria-hidden': true }

/** Knihovna: plná květina ze čtyř kruhů se světlým středem. */
export const IconLibrary = () => (
  <svg {...base}>
    <g fill="currentColor">
      <circle cx="12" cy="6.8" r="4.2" />
      <circle cx="17.2" cy="12" r="4.2" />
      <circle cx="12" cy="17.2" r="4.2" />
      <circle cx="6.8" cy="12" r="4.2" />
    </g>
    <circle cx="12" cy="12" r="2" fill="var(--badge-bg)" />
  </svg>
)

/** Plánovač: tři plné kruhy různé velikosti (skupiny rostlin). */
export const IconPlanner = () => (
  <svg {...base}>
    <g fill="currentColor">
      <circle cx="8" cy="13.5" r="3.6" />
      <circle cx="15.8" cy="8" r="2.4" />
      <circle cx="16.2" cy="16.2" r="2.9" />
    </g>
  </svg>
)

/** Palety: vzorník barev, na přední kartě vyříznuté pruhy kvetení. */
export const IconMoodboard = () => (
  <svg {...base}>
    <g transform="translate(1.5 0.5)">
      <g fill="currentColor" stroke="var(--badge-bg)" strokeWidth="1.4">
        <rect x="3.2" y="3" width="6.4" height="17" rx="2" transform="rotate(60 6.4 17)" />
        <rect x="3.2" y="3" width="6.4" height="17" rx="2" transform="rotate(30 6.4 17)" />
        <rect x="3.2" y="3" width="6.4" height="17" rx="2" />
      </g>
      <g fill="var(--badge-bg)">
        <rect x="4.6" y="5.2" width="3.2" height="1.6" rx="0.8" />
        <rect x="5.4" y="8.4" width="2.8" height="1.6" rx="0.8" />
        <rect x="4.6" y="11.6" width="2.4" height="1.6" rx="0.8" />
      </g>
    </g>
  </svg>
)

/** Nastavení: tři tečky. */
export const IconSettings = () => (
  <svg {...base}>
    <g fill="currentColor">
      <circle cx="5.5" cy="12" r="2.2" />
      <circle cx="12" cy="12" r="2.2" />
      <circle cx="18.5" cy="12" r="2.2" />
    </g>
  </svg>
)

/** Projekt: otevřená složka s vějířem listů (obrysová, výplň podle podkladu). */
export const IconProject = () => (
  <svg {...base}>
    <g fill="var(--badge-bg)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <rect x="3" y="4.6" width="9" height="12.4" rx="1.8" transform="rotate(-34 7.5 10.8)" />
      <rect x="7" y="3.8" width="9" height="12.6" rx="1.8" transform="rotate(-14 11.5 10.1)" />
      <path d="M10 9.6h10.7a1.4 1.4 0 0 1 1.35 1.75l-1.85 7a2 2 0 0 1-1.95 1.5H8.4a1.2 1.2 0 0 1-1.17-1.47l1.5-7.7A1.4 1.4 0 0 1 10 9.6z" />
    </g>
  </svg>
)
