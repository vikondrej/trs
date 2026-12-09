// Synchronizace přes Supabase: offline-first, poslední změna vyhrává.
import { createClient, type Session } from '@supabase/supabase-js'
import { db, onLocalChange } from './db'
import { normalizePlant, type Bed, type Moodboard, type Photo, type Plant, type Planting, type Project } from './types'

// Veřejné údaje projektu (publishable key je určený pro klienta; data chrání RLS).
const SUPABASE_URL = 'https://ekdgudafcryrqtaohdjd.supabase.co'
const SUPABASE_KEY = 'sb_publishable_DxpVW1yy3lryFCBeuxV0kg_JjD0S7iv'

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
})

type Kind = 'plant' | 'bed' | 'planting' | 'moodboard' | 'project'
type Row = Plant | Bed | Planting | Moodboard | Project
const tables = { plant: db.plants, bed: db.beds, planting: db.plantings, moodboard: db.moodboards, project: db.projects } as const
/** Druhy přidané později: mají vlastní značku odeslání a chyba (např. starší schéma
 *  v Supabase) nezastaví synchronizaci ostatních dat. */
const LATER_KINDS: Kind[] = ['moodboard', 'project']

export type SyncState =
  | { status: 'off' }
  | { status: 'syncing' }
  | { status: 'ok'; at: number }
  | { status: 'error'; message: string }

let state: SyncState = { status: 'off' }
const stateListeners = new Set<(s: SyncState) => void>()
export const getSyncState = () => state
export const onSyncState = (fn: (s: SyncState) => void) => {
  stateListeners.add(fn)
  return () => stateListeners.delete(fn)
}
const setState = (s: SyncState) => {
  state = s
  stateListeners.forEach((fn) => fn(s))
}

const getMeta = async <T>(key: string, def: T) => ((await db.meta.get(key))?.value as T) ?? def
const setMeta = (key: string, value: unknown) => db.meta.put({ key, value })

// ---------- fotky ----------

async function uploadPhotos(uid: string, p: Plant): Promise<Plant> {
  let changed = false
  const photos: Photo[] = []
  for (const ph of p.photos) {
    if (ph.blob && !ph.storagePath) {
      // Prázdný soubor (na iPadu se fotka v úložišti prohlížeče někdy ztratí) nenahráváme.
      if (!ph.blob.size) {
        console.warn('Fotka bez obsahu, přeskakuji', p.id, ph.id)
        photos.push(ph)
        continue
      }
      const path = `${uid}/${ph.id}`
      const { error } = await supabase.storage
        .from('photos')
        .upload(path, ph.blob, { upsert: true, contentType: ph.blob.type || 'image/jpeg' })
      if (error) {
        // Chyba jedné fotky nezastaví synchronizaci ostatních dat; zkusí se znovu příště.
        console.warn('Nahrání fotky selhalo', p.id, ph.id, error)
        photos.push(ph)
        continue
      }
      photos.push({ ...ph, storagePath: path })
      changed = true
    } else photos.push(ph)
  }
  if (!changed) return p
  const next = { ...p, photos }
  await db.plants.put(next) // stejné updatedAt, jen doplněná cesta
  return next
}

/** Do cloudu jdou jen metadata fotek, ne samotný soubor. */
const stripBlobs = (p: Plant): Plant => ({
  ...p,
  photos: p.photos.map(({ blob: _b, ...rest }) => (rest.storagePath ? { ...rest, url: '' } : rest)),
})

async function attachBlobs(remote: Plant, local?: Plant): Promise<Plant> {
  const photos = await Promise.all(
    remote.photos.map(async (ph) => {
      if (!ph.storagePath) return ph
      const have = local?.photos.find((x) => x.id === ph.id)?.blob
      if (have) return { ...ph, blob: have }
      const { data } = await supabase.storage.from('photos').download(ph.storagePath)
      return data ? { ...ph, blob: data } : ph
    }),
  )
  return { ...remote, photos }
}

// ---------- push / pull ----------

async function pushRpc(rows: unknown[]) {
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase.rpc('push_records', { rows: rows.slice(i, i + 200) })
    if (error) throw error
  }
}

async function push(uid: string) {
  // jednorázově odeslat vše znovu: dřívější importy se staršími časy se do cloudu nedostaly
  const repushed = await getMeta<boolean>('repushAll1', false)
  const since = repushed ? await getMeta<number>('pushedUpTo', 0) : 0
  let maxSeen = since
  const rows: { id: string; kind: Kind; data: unknown; updated_at: number; deleted: boolean }[] = []

  for (const kind of Object.keys(tables) as Kind[]) {
    if (LATER_KINDS.includes(kind)) continue
    const changed = (await tables[kind].where('updatedAt').above(since).toArray()) as Row[]
    for (let r of changed) {
      if (kind === 'plant') r = stripBlobs(await uploadPhotos(uid, r as Plant))
      rows.push({ id: r.id, kind, data: r, updated_at: r.updatedAt, deleted: !!r.deleted })
      maxSeen = Math.max(maxSeen, r.updatedAt)
    }
  }
  await pushRpc(rows)
  await setMeta('pushedUpTo', maxSeen)
  if (!repushed) await setMeta('repushAll1', true)

  for (const kind of LATER_KINDS) {
    const key = `pushedUpTo:${kind}`
    const since2 = await getMeta<number>(key, 0)
    const changed = (await tables[kind].where('updatedAt').above(since2).toArray()) as Row[]
    if (!changed.length) continue
    try {
      await pushRpc(changed.map((r) => ({ id: r.id, kind, data: r, updated_at: r.updatedAt, deleted: !!r.deleted })))
      await setMeta(key, Math.max(since2, ...changed.map((r) => r.updatedAt)))
    } catch (e) {
      console.warn(`Synchronizace ${kind} selhala (chybí úprava schématu?)`, e)
    }
  }
}

async function pull() {
  let since = await getMeta<string>('pulledUpTo', '1970-01-01T00:00:00Z')
  for (;;) {
    const { data, error } = await supabase
      .from('records')
      .select('id, kind, data, updated_at, deleted, server_updated')
      .gt('server_updated', since)
      .order('server_updated')
      .limit(500)
    if (error) throw error
    if (!data?.length) break
    for (const r of data as { id: string; kind: Kind; data: Row; updated_at: number; server_updated: string }[]) {
      const table = tables[r.kind]
      if (!table) {
        since = r.server_updated
        continue
      }
      const local = (await table.get(r.id)) as Row | undefined
      if (!local || local.updatedAt < r.updated_at) {
        const row =
          r.kind === 'plant'
            ? normalizePlant(await attachBlobs(r.data as Plant, local as Plant | undefined))
            : r.data
        await (table as typeof db.plants).put(row as Plant)
      }
      since = r.server_updated
    }
    await setMeta('pulledUpTo', since)
    if (data.length < 500) break
  }
}

let running: Promise<void> | null = null
let again = false

export async function syncNow(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    const { data } = await supabase.auth.getSession()
    const uid = data.session?.user.id
    if (!uid) return setState({ status: 'off' })
    if (!navigator.onLine) return setState({ status: 'error', message: 'Offline, synchronizuji po připojení.' })
    setState({ status: 'syncing' })
    try {
      await push(uid)
      await pull()
      setState({ status: 'ok', at: Date.now() })
    } catch (e) {
      setState({ status: 'error', message: (e as Error).message })
    }
  })()
  try {
    await running
  } finally {
    running = null
    if (again) {
      again = false
      void syncNow()
    }
  }
}

let debounce: ReturnType<typeof setTimeout> | undefined
const scheduleSync = () => {
  clearTimeout(debounce)
  debounce = setTimeout(() => void syncNow(), 2000)
}

/** Spustit jednou při startu aplikace. */
export function startSync() {
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_IN') void syncNow()
    if (event === 'SIGNED_OUT') setState({ status: 'off' })
  })
  onLocalChange(scheduleSync)
  window.addEventListener('online', () => void syncNow())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow()
  })
  setInterval(() => document.visibilityState === 'visible' && void syncNow(), 5 * 60 * 1000)
  void syncNow()
}

// ---------- přihlášení ----------

export async function getSession(): Promise<Session | null> {
  return (await supabase.auth.getSession()).data.session
}

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

export async function signUp(email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) throw error
  return data.session ? 'signed-in' : 'confirm-email'
}

export async function signOut() {
  await supabase.auth.signOut()
}
