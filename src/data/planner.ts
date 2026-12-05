import type { Bed, Plant, Planting } from './types'
import { plantName } from './types'

/** Plocha mnohoúhelníku v m². */
export function polygonArea(pts: { x: number; y: number }[]): number {
  let a = 0
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    const q = pts[(i + 1) % pts.length]
    a += p.x * q.y - q.x * p.y
  }
  return Math.abs(a) / 2
}

export function bedSize(b: Bed) {
  const xs = b.shape.map((p) => p.x)
  const ys = b.shape.map((p) => p.y)
  return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }
}

export const rectShape = (w: number, h: number) => [
  { x: 0, y: 0 },
  { x: w, y: 0 },
  { x: w, y: h },
  { x: 0, y: h },
]

/** Spon (ks/m²): zadaný, jinak odvozený ze šířky trsu. */
export function densityOf(p: Plant): number | undefined {
  if (p.perM2) return p.perM2
  if (p.widthCm) return 1 / (p.widthCm / 100) ** 2
  return undefined
}

/** Počet kusů pro skupinu daného poloměru. */
export function countFor(p: Plant, radius: number): number {
  const d = densityOf(p)
  if (!d) return 1
  return Math.max(1, Math.round(Math.PI * radius * radius * d))
}

/** Výchozí poloměr nové skupiny: zhruba 3 rostliny, aspoň 25 cm. */
export function defaultRadius(p: Plant): number {
  const w = p.widthCm ? p.widthCm / 100 : 0.4
  return Math.max(0.25, Math.round(w * 0.9 * 20) / 20)
}

export function fitsBed(p: Plant, b: Bed): { ok: boolean; reasons: string[] } {
  const reasons: string[] = []
  if (p.light.length && !p.light.includes(b.light) && !(b.light === 'slunce' && p.light.includes('snasi_slunce')))
    reasons.push('jiné světlo')
  if (p.moisture.length && !p.moisture.includes(b.moisture)) reasons.push('jiná vlhkost')
  return { ok: reasons.length === 0, reasons }
}

export const maxHeight = (p: Plant) => p.heightCm?.max ?? p.heightCm?.min ?? (p.tree?.heightM?.max ?? 0) * 100

export interface Warning {
  plantingIds: string[]
  text: string
}

/**
 * Kontroly: nevhodné stanoviště a vysoká rostlina před nízkou.
 * Pohled je ze spodní strany plánu (větší y = blíž k divákovi).
 */
export function checkBed(bed: Bed, plantings: Planting[], plants: Map<string, Plant>): Warning[] {
  const out: Warning[] = []
  for (const pl of plantings) {
    const p = plants.get(pl.plantId)
    if (!p) continue
    const f = fitsBed(p, bed)
    if (!f.ok) out.push({ plantingIds: [pl.id], text: `${plantName(p)}: ${f.reasons.join(', ')}` })
  }
  for (const a of plantings) {
    for (const b of plantings) {
      if (a === b) continue
      const pa = plants.get(a.plantId)
      const pb = plants.get(b.plantId)
      if (!pa || !pb) continue
      const ha = maxHeight(pa)
      const hb = maxHeight(pb)
      const overlapX = Math.abs(a.x - b.x) < (a.radius + b.radius) * 0.8
      const aInFront = a.y > b.y + Math.max(a.radius, b.radius) * 0.5
      if (overlapX && aInFront && ha > hb + 20 && ha > hb * 1.4) {
        out.push({
          plantingIds: [a.id, b.id],
          text: `${plantName(pa)} (${ha} cm) zakrývá ${plantName(pb)} (${hb} cm)`,
        })
      }
    }
  }
  return out
}

/** Nákupní seznam: součty kusů podle rostliny. */
export function shoppingList(plantings: Planting[], plants: Map<string, Plant>) {
  const m = new Map<string, { plant: Plant; count: number }>()
  for (const pl of plantings) {
    const p = plants.get(pl.plantId)
    if (!p) continue
    const cur = m.get(p.id) ?? { plant: p, count: 0 }
    cur.count += pl.count
    m.set(p.id, cur)
  }
  return [...m.values()].sort((a, b) => plantName(a.plant).localeCompare(plantName(b.plant), 'cs'))
}

/** Zkratka do kolečka v plánu, např. "SaNe". */
export function shortCode(p: Plant): string {
  const g = p.genus.slice(0, 2)
  const s = (p.species ?? '').replace(/[×x]\s+/, '').trim().slice(0, 2)
  return (g.charAt(0).toUpperCase() + g.slice(1) + s.charAt(0).toUpperCase() + s.slice(1)) || '?'
}
