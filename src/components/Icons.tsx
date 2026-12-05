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
