// Automatické doplnění fotek k rostlinám bez fotky. Běží v prohlížeči (Commons a iNaturalist povolují CORS).
// Pořadí: přesná fotka kultivaru (Commons) → fotka druhu (iNaturalist, Commons) → fotka rodu.
// Každá fotka nese úroveň shody (photo.match), aby šlo poznat ilustrační fotky a co je potřeba zkontrolovat.
import { db, newId, savePlant } from './db'
import type { Photo, Plant } from './types'

const stripHtml = (s?: string) =>
  s ? new DOMParser().parseFromString(s, 'text/html').body.textContent?.trim() ?? '' : ''

/** Normalizace pro porovnání názvů: malá písmena, bez diakritiky, uvozovek a interpunkce. */
export const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/×/g, 'x')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// iNaturalist žádá nejvýš ~60 požadavků za minutu.
let lastInat = 0
async function inatFetch(url: string) {
  const wait = lastInat + 1100 - Date.now()
  if (wait > 0) await sleep(wait)
  lastInat = Date.now()
  const r = await fetch(url)
  if (r.status === 429) {
    await sleep(30000)
    return inatFetch(url)
  }
  return r.json()
}

interface CommonsPage {
  index: number
  title: string
  imageinfo?: { url: string; thumburl?: string; descriptionurl: string; extmetadata?: Record<string, { value: string }> }[]
}

const EXCLUDE = '-herbarium -illustration -drawing -Köhler -Thomé -map -distribution -seed -seeds -packet'

async function commonsSearch(search: string, limit = 15): Promise<CommonsPage[]> {
  const u = new URL('https://commons.wikimedia.org/w/api.php')
  u.search = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: `filetype:bitmap filew:>700 ${search} ${EXCLUDE}`,
    gsrnamespace: '6',
    gsrlimit: String(limit),
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '1000',
    iiextmetadatafilter: 'Artist|LicenseShortName',
    format: 'json',
    origin: '*',
    maxlag: '5',
  }).toString()
  const pages = (await (await fetch(u)).json()).query?.pages as Record<string, CommonsPage> | undefined
  return pages ? Object.values(pages).sort((a, b) => a.index - b.index) : []
}

function commonsPhoto(p: CommonsPage, match: Photo['match']): Photo | null {
  const ii = p.imageinfo?.[0]
  const lic = ii?.extmetadata?.LicenseShortName?.value
  if (!ii || !lic) return null
  return {
    id: newId(),
    url: ii.thumburl ?? ii.url,
    sourceUrl: ii.descriptionurl,
    author: stripHtml(ii.extmetadata?.Artist?.value) || 'neuveden',
    license: lic,
    source: 'Wikimedia Commons',
    match,
    auto: true,
  }
}

/** Název souboru musí obsahovat rod i celý název kultivaru (jinak riziko záměny). */
async function cultivarFromCommons(p: Plant): Promise<Photo | null> {
  if (!p.cultivar) return null
  const cv = p.cultivar.replace(/['‘’"]/g, '')
  const hits = await commonsSearch(`intitle:"${cv}" intitle:"${p.genus}"`)
  const nCv = ` ${norm(cv)} `
  const nGen = norm(p.genus)
    for (const h of hits) {
    const t = ` ${norm(h.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, ''))} `
    if (!t.includes(` ${nGen} `) || !t.includes(nCv)) continue
    const ph = commonsPhoto(h, 'kultivar')
    if (ph) return { ...ph, taxon: h.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, '') }
  }
  return null
}

interface InatTaxon {
  id: number
  name: string
  rank: string
  default_photo?: { id: number; medium_url: string; license_code: string | null; attribution: string } | null
}

async function inatTaxon(name: string, rank: string): Promise<InatTaxon | null> {
  const d = await inatFetch(
    `https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(name)}&rank=${rank}&is_active=true&per_page=10`,
  )
  const want = norm(name)
  return ((d.results ?? []) as InatTaxon[]).find((t) => norm(t.name) === want) ?? null
}

function inatPhoto(t: InatTaxon, match: Photo['match']): Photo | null {
  const ph = t.default_photo
  if (!ph?.license_code) return null
  return {
    id: newId(),
    url: ph.medium_url.replace('/medium.', '/large.'),
    sourceUrl: `https://www.inaturalist.org/taxa/${t.id}`,
    author: ph.attribution.replace(/^\(c\)\s*/i, '').replace(/,.*$/, ''),
    license: ph.license_code.toUpperCase(),
    source: 'iNaturalist',
    match,
    auto: true,
  }
}

async function speciesPhoto(p: Plant): Promise<Photo | null> {
  if (!p.species || /^(x|×)?\s*$/.test(p.species)) return null
  const sp = `${p.genus} ${p.species.replace(/^x\s+/, '× ')}`
  const t = await inatTaxon(sp, 'species,hybrid')
  const ph = t && inatPhoto(t, 'druh')
  if (ph) return { ...ph, taxon: t!.name }
  // záloha: Commons, název souboru musí obsahovat přesný název druhu
  const want = ` ${norm(sp)} `
  for (const h of await commonsSearch(`intitle:"${p.genus} ${p.species.replace(/^(x|×)\s+/, '')}"`)) {
    const t2 = ` ${norm(h.title.replace(/^File:/, ''))} `
    if (t2.includes(want) || t2.includes(` ${norm(p.genus + ' ' + p.species.replace(/^(x|×)\s+/, ''))} `)) {
      const c = commonsPhoto(h, 'druh')
      if (c) return { ...c, taxon: sp }
    }
  }
  return null
}

async function genusPhoto(p: Plant): Promise<Photo | null> {
  const t = await inatTaxon(p.genus, 'genus')
  const ph = t ? inatPhoto(t, 'rod') : null
  return ph && { ...ph, taxon: t!.name }
}

/** Najde jednu fotku pro rostlinu; nejpřesnější dostupnou. */
export async function findPhoto(p: Plant, allowGenus: boolean): Promise<Photo | null> {
  return (
    (await cultivarFromCommons(p)) ??
    (await speciesPhoto(p)) ??
    (allowGenus ? await genusPhoto(p) : null)
  )
}

/** Fotku je potřeba zkontrolovat: shoda kultivaru podle názvu souboru, nebo jen rod. */
export const needsCheck = (ph: Photo) => !!ph.auto && !ph.checked && (ph.match === 'kultivar' || ph.match === 'rod')

/** Štítek ilustrační fotky, nebo nic, když fotka odpovídá přesně. */
export function illustrativeLabel(p: Pick<Plant, 'cultivar' | 'species'>, ph?: Photo): string | null {
  if (!ph?.match) return null
  if (ph.match === 'rod') return 'ilustrační – rod'
  if (ph.match === 'druh' && p.cultivar) return 'ilustrační – druh'
  return null
}

export interface AutoProgress {
  done: number
  total: number
  found: { kultivar: number; druh: number; rod: number }
  none: number
  current?: string
  errors: number
}

/**
 * Projde rostliny bez fotky, které se ještě nezkoušely (photoAutoAt), a doplní fotku.
 * Výsledek se ukládá průběžně, takže po přerušení lze navázat.
 */
export async function runAutoPhotos(
  opts: { types: Plant['type'][]; allowGenus: boolean; retry: boolean },
  onProgress: (p: AutoProgress) => void,
  signal: AbortSignal,
) {
  const all = await db.plants.toArray()
  const todo = all
    .filter((p) => !p.deleted && !p.photos.length && opts.types.includes(p.type))
    .filter((p) => opts.retry || !p.photoAutoAt)
    .sort((a, b) => a.genus.localeCompare(b.genus) || (a.species ?? '').localeCompare(b.species ?? ''))
  const prog: AutoProgress = { done: 0, total: todo.length, found: { kultivar: 0, druh: 0, rod: 0 }, none: 0, errors: 0 }
  onProgress({ ...prog })
  for (const p of todo) {
    if (signal.aborted) break
    prog.current = [p.genus, p.species, p.cultivar && `'${p.cultivar}'`].filter(Boolean).join(' ')
    onProgress({ ...prog, found: { ...prog.found } })
    try {
      const ph = await findPhoto(p, opts.allowGenus)
      const fresh = await db.plants.get(p.id)
      if (fresh && !fresh.photos.length) {
        await savePlant({ ...fresh, photos: ph ? [ph] : [], photoAutoAt: Date.now() })
      }
      if (ph?.match) prog.found[ph.match]++
      else prog.none++
    } catch {
      prog.errors++
      await sleep(3000)
    }
    prog.done++
    onProgress({ ...prog, found: { ...prog.found } })
  }
  prog.current = undefined
  onProgress({ ...prog, found: { ...prog.found } })
}
