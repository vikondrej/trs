import { COLOR_SWATCH, MONTHS, isWoodyType, plantName, type Plant, type PlantType } from '../data/types'

export const IMAGES_PER_PAGE = 18 // 3 řádky × 6
export const ROWS_PER_PALETTE = 32

export const GROUPS: { type: PlantType; label: string; title: string }[] = [
  { type: 'trvalka', label: 'Trvalky', title: 'Navrhovaný sortiment trvalek' },
  { type: 'ker', label: 'Keře', title: 'Navrhovaný sortiment keřů' },
  { type: 'popinava', label: 'Popínavé', title: 'Navrhovaný sortiment popínavých rostlin' },
  { type: 'strom', label: 'Stromy', title: 'Navrhovaný sortiment stromů' },
  { type: 'jina', label: 'Ostatní', title: 'Navrhovaný sortiment ostatních rostlin' },
]

export const byName = (a: Plant, b: Plant) => plantName(a).localeCompare(plantName(b), 'cs')

export function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n))
  return out
}

export function druhu(n: number) {
  return `${n} ${n === 1 ? 'druh' : n >= 2 && n <= 4 ? 'druhy' : 'druhů'}`
}

/** Souvislé úseky kvetení, např. [6,7,8,9] → [[6,9]]. */
export function bloomRuns(months: number[]): [number, number][] {
  const m = [...new Set(months)].filter((x) => x >= 1 && x <= 12).sort((a, b) => a - b)
  const runs: [number, number][] = []
  for (const x of m) {
    const last = runs[runs.length - 1]
    if (last && x === last[1] + 1) last[1] = x
    else runs.push([x, x])
  }
  return runs
}

/** Barva pruhu kvetení / zástupné plochy podle barvy květu. */
export function bloomColor(p: Plant): string {
  const cols = p.flowerColors
  if (!cols.length) return '#b9c2b4'
  if (cols[0] === 'vícebarevná' || cols.length > 1) {
    const sw = cols.filter((c) => c !== 'vícebarevná').map((c) => COLOR_SWATCH[c])
    if (sw.length >= 2) return `linear-gradient(90deg, ${sw.join(', ')})`
    if (sw.length === 1) return sw[0]
    return 'linear-gradient(90deg,#d64545,#f2c94c,#4a7fd6)'
  }
  return COLOR_SWATCH[cols[0]]
}

/** Světlé barvy (bílá, krémová) potřebují obrys, jinak na bílém papíře zmizí. */
export const needsOutline = (p: Plant) =>
  p.flowerColors.length === 1 && (p.flowerColors[0] === 'bílá' || p.flowerColors[0] === 'krémová')

const fmt = (n: number) => String(n).replace('.', ',')

export function heightText(p: Plant): string {
  const t = p.tree?.heightM
  if (isWoodyType(p.type) && (t?.min || t?.max)) {
    return t.min && t.max && t.min !== t.max ? `${fmt(t.min)}–${fmt(t.max)} m` : `${fmt((t.max ?? t.min)!)} m`
  }
  const h = p.heightCm
  if (!h?.min && !h?.max) return ''
  return h.min && h.max && h.min !== h.max ? `${h.min}–${h.max} cm` : `${h.max ?? h.min} cm`
}

export const monthLabel = (i: number) => MONTHS[i - 1]

export function today() {
  const d = new Date()
  return `${d.getMonth() + 1}/${d.getFullYear()}`
}
