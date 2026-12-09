import Dexie, { type EntityTable } from 'dexie'
import { normalizePlant, type Bed, type Moodboard, type Plant, type Planting, type Project } from './types'

export const db = new Dexie('trvalky') as Dexie & {
  plants: EntityTable<Plant, 'id'>
  beds: EntityTable<Bed, 'id'>
  plantings: EntityTable<Planting, 'id'>
  meta: EntityTable<{ key: string; value: unknown }, 'key'>
  moodboards: EntityTable<Moodboard, 'id'>
  projects: EntityTable<Project, 'id'>
}

db.version(1).stores({
  plants: 'id, updatedAt, type, genus, czechName',
  beds: 'id, updatedAt, name',
  plantings: 'id, updatedAt, bedId, plantId',
})
db.version(2).stores({
  meta: 'key',
})
// v3: typy tráva/kapradina/cibulovina → trvalka + kategorie
db.version(3)
  .stores({})
  .upgrade(async (tx) => {
    const now = Date.now()
    await tx
      .table('plants')
      .toCollection()
      .modify((p: Plant) => {
        const n = normalizePlant(p)
        if (n.type !== p.type || (n.categories?.length ?? 0) !== (p.categories?.length ?? 0)) {
          Object.assign(p, n, { updatedAt: now })
        }
      })
  })

db.version(4).stores({
  moodboards: 'id, updatedAt',
})
db.version(5).stores({
  projects: 'id, updatedAt',
})

type Listener = () => void
const changeListeners = new Set<Listener>()
/** Synchronizace se přihlásí k odběru lokálních změn. */
export const onLocalChange = (fn: Listener) => {
  changeListeners.add(fn)
  return () => changeListeners.delete(fn)
}
const notify = () => changeListeners.forEach((fn) => fn())

export const newId = () => crypto.randomUUID()

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (id: string) => UUID_RE.test(id)

/** Stálé UUID (v5) z textového ID, např. „pereny-…“ z importních souborů.
 *  Synchronizace vyžaduje UUID; stejné textové ID dá vždy stejné UUID, takže opakovaný import nic nezdvojí. */
export async function stableUuid(text: string): Promise<string> {
  const ns = '6ba7b8119dad11d180b400c04fd430c8'.match(/../g)!.map((h) => parseInt(h, 16))
  const name = new TextEncoder().encode('trs:' + text)
  const buf = new Uint8Array(ns.length + name.length)
  buf.set(ns)
  buf.set(name, ns.length)
  const b = new Uint8Array(await crypto.subtle.digest('SHA-1', buf)).slice(0, 16)
  b[6] = (b[6] & 0x0f) | 0x50
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Převede záznamy s ne-UUID ID (z dřívějšího importu) na stálá UUID. */
export async function fixNonUuidIds(): Promise<number> {
  const bad = (await db.plants.toArray()).filter((p) => !isUuid(p.id))
  if (!bad.length) return 0
  const map = new Map<string, string>()
  for (const p of bad) map.set(p.id, await stableUuid(p.id))
  await db.transaction('rw', [db.plants, db.plantings, db.moodboards, db.projects], async () => {
    for (const p of bad) {
      const id = map.get(p.id)!
      if (!(await db.plants.get(id))) await db.plants.put({ ...p, id })
      await db.plants.delete(p.id)
    }
    await db.plantings.toCollection().modify((pl) => {
      if (map.has(pl.plantId)) {
        pl.plantId = map.get(pl.plantId)!
        pl.updatedAt = Date.now()
      }
      if (pl.mix?.members.some((m) => map.has(m.plantId))) {
        pl.mix.members = pl.mix.members.map((m) => ({ ...m, plantId: map.get(m.plantId) ?? m.plantId }))
        pl.updatedAt = Date.now()
      }
    })
    for (const t of [db.moodboards, db.projects] as const)
      await (t as typeof db.moodboards).toCollection().modify((m) => {
        if (m.plantIds?.some((x) => map.has(x))) {
          m.plantIds = m.plantIds.map((x) => map.get(x) ?? x)
          m.updatedAt = Date.now()
        }
      })
  })
  notify()
  return bad.length
}

export async function savePlant(p: Plant) {
  await db.plants.put({ ...p, updatedAt: Date.now() })
  notify()
}

export async function saveBed(b: Bed) {
  await db.beds.put({ ...b, updatedAt: Date.now() })
  notify()
}

export async function savePlanting(p: Planting) {
  await db.plantings.put({ ...p, updatedAt: Date.now() })
  notify()
}

export async function deletePlanting(id: string) {
  await db.plantings.update(id, { deleted: true, updatedAt: Date.now() })
  notify()
}

export async function deleteBed(id: string) {
  const now = Date.now()
  await db.transaction('rw', db.beds, db.plantings, async () => {
    await db.beds.update(id, { deleted: true, updatedAt: now })
    await db.plantings.where('bedId').equals(id).modify({ deleted: true, updatedAt: now })
  })
  notify()
}

export async function deletePlant(id: string) {
  // měkké smazání kvůli pozdější synchronizaci
  await db.plants.update(id, { deleted: true, updatedAt: Date.now() })
  notify()
}

export async function saveMoodboard(m: Moodboard) {
  await db.moodboards.put({ ...m, updatedAt: Date.now() })
  notify()
}

export async function saveProject(p: Project) {
  await db.projects.put({ ...p, updatedAt: Date.now() })
  notify()
}

export async function deleteProject(id: string) {
  await db.projects.update(id, { deleted: true, updatedAt: Date.now() })
  notify()
}

/** Přidá rostlinu do projektu, nebo ji z něj odebere. */
export async function toggleInProject(projectId: string, plantId: string) {
  const p = await db.projects.get(projectId)
  if (!p) return
  const has = p.plantIds.includes(plantId)
  await saveProject({ ...p, plantIds: has ? p.plantIds.filter((x) => x !== plantId) : [...p.plantIds, plantId] })
}

export async function deleteMoodboard(id: string) {
  await db.moodboards.update(id, { deleted: true, updatedAt: Date.now() })
  notify()
}

/** Požádá prohlížeč o trvalé úložiště (Safari ho ochotněji dává aplikacím na ploše). */
export async function requestPersistence(): Promise<boolean | undefined> {
  if (!navigator.storage?.persist) return undefined
  if (await navigator.storage.persisted()) return true
  return navigator.storage.persist()
}

interface Backup {
  app: 'trvalky'
  version: 1
  exportedAt: string
  plants: Plant[]
  beds: Bed[]
  plantings: Planting[]
  moodboards?: Moodboard[]
  projects?: Project[]
}

async function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(r.result as string)
    r.onerror = rej
    r.readAsDataURL(b)
  })
}

export async function exportBackup(): Promise<Blob> {
  const plants = await db.plants.toArray()
  // vlastní fotky (blob) převést na data URL, aby šly do JSON
  const serial = await Promise.all(
    plants.map(async (p) => ({
      ...p,
      photos: await Promise.all(
        p.photos.map(async (ph) =>
          ph.blob ? { ...ph, blob: undefined, url: await blobToDataUrl(ph.blob) } : ph,
        ),
      ),
    })),
  )
  const data: Backup = {
    app: 'trvalky',
    version: 1,
    exportedAt: new Date().toISOString(),
    plants: serial,
    beds: await db.beds.toArray(),
    plantings: await db.plantings.toArray(),
    moodboards: await db.moodboards.toArray(),
    projects: await db.projects.toArray(),
  }
  return new Blob([JSON.stringify(data)], { type: 'application/json' })
}

/** Fotky vložené v záloze jako data URL uložíme jako vlastní fotky (blob), aby se nahrály do úložiště. */
async function dataUrlPhotosToBlobs(p: Plant): Promise<Plant> {
  if (!p.photos?.some((ph) => ph.url?.startsWith('data:'))) return p
  const photos = await Promise.all(
    p.photos.map(async (ph) => {
      if (!ph.url?.startsWith('data:')) return ph
      const blob = await (await fetch(ph.url)).blob()
      return { ...ph, url: '', blob }
    }),
  )
  return { ...p, photos }
}

/** Import: záznam se přepíše jen tehdy, když je v záloze novější. */
export async function importBackup(file: File): Promise<number> {
  const data = JSON.parse(await file.text()) as Backup
  if (data.app !== 'trvalky') throw new Error('Soubor není záloha aplikace TRS.')
  // Synchronizace vyžaduje UUID: textová ID převedeme na stálá UUID ještě před transakcí.
  const idMap = new Map<string, string>()
  for (const rows of [data.plants, data.beds, data.plantings, data.moodboards ?? [], data.projects ?? []] as { id: string }[][])
    for (const r of rows) if (!isUuid(r.id) && !idMap.has(r.id)) idMap.set(r.id, await stableUuid(r.id))
  if (idMap.size) {
    const fix = (id: string) => idMap.get(id) ?? id
    for (const rows of [data.plants, data.beds, data.plantings, data.moodboards ?? [], data.projects ?? []] as { id: string }[][])
      for (const r of rows) r.id = fix(r.id)
    for (const pl of data.plantings) {
      pl.plantId = fix(pl.plantId)
      pl.bedId = fix(pl.bedId)
    }
    for (const m of [...(data.moodboards ?? []), ...(data.projects ?? [])]) m.plantIds = m.plantIds.map(fix)
  }
  // mimo transakci: převod by ji jinak uzavřel
  data.plants = await Promise.all(data.plants.map(dataUrlPhotosToBlobs))
  let n = 0
  // importované záznamy dostanou čas importu, aby je synchronizace odeslala do cloudu
  const stamp = Date.now()
  await db.transaction('rw', [db.plants, db.beds, db.plantings, db.moodboards, db.projects], async () => {
    for (const [table, rows] of [
      [db.plants, data.plants],
      [db.beds, data.beds],
      [db.plantings, data.plantings],
      [db.moodboards, data.moodboards ?? []],
      [db.projects, data.projects ?? []],
    ] as const) {
      for (let row of rows as { id: string; updatedAt: number }[]) {
        if (table === db.plants) row = normalizePlant(row as Plant)
        const cur = await (table as Dexie.Table<{ id: string; updatedAt: number }, string>).get(row.id)
        if (!cur || cur.updatedAt < row.updatedAt) {
          await (table as Dexie.Table<{ id: string; updatedAt: number }, string>).put({ ...row, updatedAt: Math.max(row.updatedAt, stamp) })
          n++
        }
      }
    }
  })
  notify()
  return n
}
