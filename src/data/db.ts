import Dexie, { type EntityTable } from 'dexie'
import { normalizePlant, type Bed, type Moodboard, type Plant, type Planting } from './types'

export const db = new Dexie('trvalky') as Dexie & {
  plants: EntityTable<Plant, 'id'>
  beds: EntityTable<Bed, 'id'>
  plantings: EntityTable<Planting, 'id'>
  meta: EntityTable<{ key: string; value: unknown }, 'key'>
  moodboards: EntityTable<Moodboard, 'id'>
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

type Listener = () => void
const changeListeners = new Set<Listener>()
/** Synchronizace se přihlásí k odběru lokálních změn. */
export const onLocalChange = (fn: Listener) => {
  changeListeners.add(fn)
  return () => changeListeners.delete(fn)
}
const notify = () => changeListeners.forEach((fn) => fn())

export const newId = () => crypto.randomUUID()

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
  }
  return new Blob([JSON.stringify(data)], { type: 'application/json' })
}

/** Import: záznam se přepíše jen tehdy, když je v záloze novější. */
export async function importBackup(file: File): Promise<number> {
  const data = JSON.parse(await file.text()) as Backup
  if (data.app !== 'trvalky') throw new Error('Soubor není záloha aplikace Trvalky.')
  let n = 0
  await db.transaction('rw', [db.plants, db.beds, db.plantings, db.moodboards], async () => {
    for (const [table, rows] of [
      [db.plants, data.plants],
      [db.beds, data.beds],
      [db.plantings, data.plantings],
      [db.moodboards, data.moodboards ?? []],
    ] as const) {
      for (let row of rows as { id: string; updatedAt: number }[]) {
        if (table === db.plants) row = normalizePlant(row as Plant)
        const cur = await (table as Dexie.Table<{ id: string; updatedAt: number }, string>).get(row.id)
        if (!cur || cur.updatedAt < row.updatedAt) {
          await (table as Dexie.Table<{ id: string; updatedAt: number }, string>).put(row)
          n++
        }
      }
    }
  })
  notify()
  return n
}
