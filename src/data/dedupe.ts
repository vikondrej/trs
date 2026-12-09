import { db } from './db'
import { isWoodyType, plantName, type Plant } from './types'

/** Klíč pro porovnání: rod + druh + kultivar, bez ohledu na × / x, velikost písmen a „subsp. …“. */
const SYN: [RegExp, string][] = [
  [/^sophora japonica/, 'styphnolobium japonicum'],
  [/^tilia x vulgaris/, 'tilia x europaea'],
]
export function dupKey(p: Plant): string {
  let s = [p.genus, p.species, p.cultivar ? `'${p.cultivar}'` : ''].filter(Boolean).join(' ')
  s = s.toLowerCase().replace(/×/g, 'x').replace(/’/g, "'").replace(/\s+(subsp|ssp|var)\.\s+\S+/g, '')
  for (const [re, to] of SYN) s = s.replace(re, to)
  return s.replace(/\s+/g, ' ').trim()
}

export interface DupGroup {
  key: string
  name: string
  plants: Plant[]
}

/** Duplicitní dřeviny (stromy, keře, popínavky) se stejným vědeckým názvem. */
export async function findDuplicates(): Promise<DupGroup[]> {
  const plants = (await db.plants.toArray()).filter((p) => !p.deleted && isWoodyType(p.type))
  const by = new Map<string, Plant[]>()
  for (const p of plants) {
    const k = dupKey(p)
    by.set(k, [...(by.get(k) ?? []), p])
  }
  return [...by.entries()]
    .filter(([, ps]) => ps.length > 1)
    .map(([key, ps]) => ({ key, name: plantName(ps[0]), plants: ps }))
    .sort((a, b) => a.key.localeCompare(b.key))
}

const uniq = <T,>(xs: T[], key: (x: T) => string = (x) => JSON.stringify(x)) => {
  const seen = new Set<string>()
  return xs.filter((x) => {
    const k = key(x)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** Hodnoty z `base` mají přednost, chybějící se doplní z `other` (i vnořeně). */
function fill<T>(base: T, other: T): T {
  if (base == null || base === '') return other
  if (other == null || typeof base !== 'object' || Array.isArray(base) || typeof other !== 'object') return base
  const out: Record<string, unknown> = { ...(other as Record<string, unknown>) }
  for (const [k, v] of Object.entries(base as Record<string, unknown>))
    out[k] = fill(v, (other as Record<string, unknown>)[k])
  return out as T
}

/** Sloučí skupinu do jednoho záznamu. Zůstává ID záznamu, který je použitý v záhonech nebo paletách. */
export async function mergeGroup(g: DupGroup): Promise<Plant> {
  const used = new Set<string>()
  for (const pl of await db.plantings.toArray()) if (!pl.deleted) used.add(pl.plantId)
  for (const m of [...(await db.moodboards.toArray()), ...(await db.projects.toArray())]) if (!m.deleted) m.plantIds.forEach((id) => used.add(id))
  // nejnovější data mají přednost, ID ponecháme z použitého (jinak nejstaršího) záznamu
  const byNew = [...g.plants].sort((a, b) => b.updatedAt - a.updatedAt)
  const keep = g.plants.find((p) => used.has(p.id)) ?? [...g.plants].sort((a, b) => a.updatedAt - b.updatedAt)[0]
  let merged = byNew[0]
  for (const p of byNew.slice(1)) merged = fill(merged, p)
  const all = byNew
  const notes = uniq(all.map((p) => p.notes?.trim()).filter((n): n is string => !!n))
  const now = Date.now()
  const out: Plant = {
    ...merged,
    id: keep.id,
    updatedAt: now,
    deleted: false,
    favorite: all.some((p) => p.favorite) || undefined,
    categories: uniq(all.flatMap((p) => p.categories ?? [])),
    synonyms: uniq(all.flatMap((p) => p.synonyms ?? [])),
    flowerColors: uniq(all.flatMap((p) => p.flowerColors)),
    bloomMonths: uniq(all.flatMap((p) => p.bloomMonths)).sort((a, b) => a - b),
    light: uniq(all.flatMap((p) => p.light)),
    moisture: uniq(all.flatMap((p) => p.moisture)),
    roles: uniq(all.flatMap((p) => p.roles ?? [])),
    sources: uniq(all.flatMap((p) => p.sources ?? []), (s) => `${s.url}|${s.title}`),
    // fotky: nejdřív ty z ponechaného záznamu, pak ostatní
    photos: uniq(
      [keep, ...all.filter((p) => p !== keep)].flatMap((p) => p.photos),
      (ph) => ph.storagePath || ph.url || ph.id,
    ),
    notes: notes.join('\n\n— sloučeno z duplicitní karty —\n\n'),
  }
  if (!out.synonyms?.length) delete out.synonyms
  await db.transaction('rw', [db.plants, db.plantings, db.moodboards, db.projects], async () => {
    await db.plants.put(out)
    const gone = g.plants.filter((p) => p.id !== keep.id).map((p) => p.id)
    for (const id of gone) await db.plants.update(id, { deleted: true, updatedAt: now })
    await db.plantings.where('plantId').anyOf(gone).modify({ plantId: keep.id, updatedAt: now })
    await db.plantings.toCollection().modify((pl) => {
      if (pl.mix?.members.some((m) => gone.includes(m.plantId))) {
        pl.mix.members = pl.mix.members.map((m) => (gone.includes(m.plantId) ? { ...m, plantId: keep.id } : m))
        pl.updatedAt = now
      }
    })
    for (const t of [db.moodboards, db.projects] as const)
      for (const m of await (t as typeof db.moodboards).toArray())
        if (m.plantIds.some((id) => gone.includes(id)))
          await (t as typeof db.moodboards).put({ ...m, plantIds: uniq(m.plantIds.map((id) => (gone.includes(id) ? keep.id : id))), updatedAt: now })
  })
  return out
}
