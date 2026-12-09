import type { Bed, Plant, PlantMix, Planting } from './types'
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

/** Skutečná šířka jedné rostliny v metrech (trs trvalky, koruna keře či stromu). */
export function plantWidthM(p: Plant): number {
  const tw = p.tree?.widthM
  const woody = tw?.min ?? tw?.max // rozmezí koruny: začíná se menší hodnotou
  if (woody) return woody
  if (p.widthCm) return p.widthCm / 100
  if (p.perM2) return 1 / Math.sqrt(p.perM2)
  return p.type === 'strom' ? 6 : p.type === 'ker' ? 1.5 : 0.4
}

/** Vzdálenost mezi rostlinami ve skupině (m): ze sponu, jinak šířka rostliny. */
export function spacingM(p: Plant): number {
  return p.perM2 ? 1 / Math.sqrt(p.perM2) : plantWidthM(p)
}

/** Spon (ks/m²): zadaný, jinak odvozený ze šířky rostliny. */
export function densityOf(p: Plant): number {
  return p.perM2 || 1 / spacingM(p) ** 2
}

/** Počet kusů pro skupinu daného poloměru. */
export function countFor(p: Plant, radius: number): number {
  return Math.max(1, Math.round(Math.PI * radius * radius * densityOf(p)))
}

/** Rostlina se sází jednotlivě (strom, keř bez plošného sponu). */
export const isSpecimen = (p: Plant) => p.type === 'strom' || ((p.type === 'ker' || p.type === 'popinava') && !p.perM2)

/** Výchozí poloměr nové skupiny: solitér = šířka koruny, trvalky skupina zhruba 5 ks. */
export function defaultRadius(p: Plant): number {
  if (isSpecimen(p)) return Math.max(0.15, plantWidthM(p) / 2)
  const r = Math.sqrt(5 / (Math.PI * densityOf(p)))
  return Math.max(spacingM(p) / 2, Math.round(r * 20) / 20)
}

/** Rozmístění kusů ve skupině (slunečnicový vzor), souřadnice relativně ke středu. */
export function dotsFor(count: number, radius: number): { x: number; y: number }[] {
  if (count <= 1) return [{ x: 0, y: 0 }]
  const out = []
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < count; i++) {
    const r = radius * Math.sqrt((i + 0.5) / count)
    out.push({ x: Math.cos(i * golden) * r, y: Math.sin(i * golden) * r })
  }
  return out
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
    if (pl.mix) {
      for (const m of pl.mix.members) {
        const p = plants.get(m.plantId)
        const f = p && fitsBed(p, bed)
        if (p && f && !f.ok) out.push({ plantingIds: [pl.id], text: `Směs – ${plantName(p)}: ${f.reasons.join(', ')}` })
      }
      continue
    }
    const p = plants.get(pl.plantId)
    if (!p) continue
    const f = fitsBed(p, bed)
    if (!f.ok) out.push({ plantingIds: [pl.id], text: `${plantName(p)}: ${f.reasons.join(', ')}` })
  }
  const groups = plantings.filter((p) => !p.mix)
  for (const a of groups) {
    for (const b of groups) {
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
  const add = (id: string, n: number) => {
    const p = plants.get(id)
    if (!p || !n) return
    const cur = m.get(p.id) ?? { plant: p, count: 0 }
    cur.count += n
    m.set(p.id, cur)
  }
  for (const pl of plantings) {
    if (pl.mix) mixCounts(pl.mix).forEach((n, id) => add(id, n))
    else add(pl.plantId, pl.count)
  }
  return [...m.values()].sort((a, b) => plantName(a.plant).localeCompare(plantName(b.plant), 'cs'))
}

/** Zkratka do kolečka v plánu, např. "SaNe". */
export function shortCode(p: Plant): string {
  const g = p.genus.slice(0, 2)
  const s = (p.species ?? '').replace(/[×x]\s+/, '').trim().slice(0, 2)
  return (g.charAt(0).toUpperCase() + g.slice(1) + s.charAt(0).toUpperCase() + s.slice(1)) || '?'
}

// ---------- směs (divoká výsadba) ----------

/** Celkový počet kusů ve směsi. */
export const mixTotal = (mix: PlantMix) => Math.max(1, Math.round(mix.w * mix.h * mix.density))

/** Kusy jednotlivých druhů podle podílů (metoda největších zbytků). */
export function mixCounts(mix: PlantMix): Map<string, number> {
  const out = new Map<string, number>()
  const members = mix.members.filter((m) => m.share > 0)
  const sum = members.reduce((a, m) => a + m.share, 0)
  if (!sum) return out
  const total = mixTotal(mix)
  const raw = members.map((m) => ({ id: m.plantId, v: (total * m.share) / sum }))
  let left = total
  for (const r of raw) {
    const n = Math.floor(r.v)
    out.set(r.id, n)
    left -= n
  }
  for (const r of [...raw].sort((a, b) => (b.v % 1) - (a.v % 1)).slice(0, left)) out.set(r.id, (out.get(r.id) ?? 0) + 1)
  return out
}

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Náhodné, ale rovnoměrné rozmístění kusů směsi (souřadnice relativně ke středu plochy). */
export function mixPoints(mix: PlantMix): { x: number; y: number; plantId: string }[] {
  const counts = mixCounts(mix)
  const ids: string[] = []
  counts.forEach((n, id) => {
    for (let i = 0; i < n; i++) ids.push(id)
  })
  const n = ids.length
  if (!n) return []
  const r = rng(mix.seed)
  // druhy zamíchat
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  // mřížka s náhodným posunem uvnitř buňky = přirozený dojem bez shluků
  const cols = Math.max(1, Math.round(Math.sqrt((n * mix.w) / mix.h)))
  const rows = Math.max(1, Math.ceil(n / cols))
  const cells: { c: number; r: number }[] = []
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) cells.push({ c: x, r: y })
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[cells[i], cells[j]] = [cells[j], cells[i]]
  }
  const cw = mix.w / cols
  const ch = mix.h / rows
  return ids.map((plantId, i) => {
    const cell = cells[i]
    return {
      plantId,
      x: -mix.w / 2 + (cell.c + 0.15 + r() * 0.7) * cw,
      y: -mix.h / 2 + (cell.r + 0.15 + r() * 0.7) * ch,
    }
  })
}
