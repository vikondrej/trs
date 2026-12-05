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

/** Moodboardy: mřížka čtyř plných čtverců. */
export const IconMoodboard = () => (
  <svg {...base}>
    <g fill="currentColor">
      <rect x="3.5" y="3.5" width="7.6" height="7.6" rx="1.6" />
      <rect x="12.9" y="3.5" width="7.6" height="7.6" rx="1.6" />
      <rect x="3.5" y="12.9" width="7.6" height="7.6" rx="1.6" />
      <rect x="12.9" y="12.9" width="7.6" height="7.6" rx="1.6" />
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
