// Dohledání názvů a fotek z veřejných zdrojů. Volá se z prohlížeče (CORS: origin=*).
import type { Photo } from './types'
import { newId } from './db'

const stripHtml = (s?: string) =>
  s ? new DOMParser().parseFromString(s, 'text/html').body.textContent?.trim() ?? '' : ''

export interface NameHit {
  qid: string
  scientific: string
  czechName?: string | undefined
  description?: string | undefined
}

/** Wikidata (CC0): vědecký název (P225) a český název. */
export async function lookupNames(query: string): Promise<NameHit[]> {
  const s = new URL('https://www.wikidata.org/w/api.php')
  s.search = new URLSearchParams({
    action: 'wbsearchentities',
    search: query,
    language: 'cs',
    uselang: 'cs',
    type: 'item',
    limit: '8',
    format: 'json',
    origin: '*',
  }).toString()
  const found = (await (await fetch(s)).json()).search as { id: string; description?: string }[]
  if (!found?.length) return []

  const g = new URL('https://www.wikidata.org/w/api.php')
  g.search = new URLSearchParams({
    action: 'wbgetentities',
    ids: found.map((f) => f.id).join('|'),
    props: 'labels|claims',
    languages: 'cs|la',
    format: 'json',
    origin: '*',
  }).toString()
  const ents = (await (await fetch(g)).json()).entities as Record<string, WdEntity>
  return found
    .map((f): NameHit | null => {
      const e = ents[f.id]
      const sci = e?.claims?.P225?.[0]?.mainsnak?.datavalue?.value as string | undefined
      if (!sci) return null
      return {
        qid: f.id,
        scientific: sci,
        czechName: e.labels?.cs?.value !== sci ? e.labels?.cs?.value : undefined,
        description: f.description,
      }
    })
    .filter((x): x is NameHit => x !== null)
}

interface WdEntity {
  labels?: Record<string, { value: string }>
  claims?: Record<string, { mainsnak?: { datavalue?: { value: unknown } } }[]>
}

const COMMONS_EXCLUDE = '-herbarium -illustration -drawing -Köhler -Thomé -map -distribution -range'

/** Jedno hledání na Commons (jen soubory s licencí). */
async function commonsQuery(search: string, limit: number, label?: string): Promise<Photo[]> {
  const u = new URL('https://commons.wikimedia.org/w/api.php')
  u.search = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: `filetype:bitmap ${search} ${COMMONS_EXCLUDE}`,
    gsrnamespace: '6',
    gsrlimit: String(limit),
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '1200',
    iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl',
    format: 'json',
    origin: '*',
  }).toString()
  const pages = (await (await fetch(u)).json()).query?.pages as
    | Record<string, { index: number; title: string; imageinfo?: CommonsInfo[] }>
    | undefined
  if (!pages) return []
  return Object.values(pages)
    .sort((a, b) => a.index - b.index)
    .flatMap((p) => {
      const ii = p.imageinfo?.[0]
      if (!ii) return []
      const lic = ii.extmetadata?.LicenseShortName?.value
      if (!lic) return []
      return [
        {
          id: newId(),
          url: ii.thumburl ?? ii.url,
          sourceUrl: ii.descriptionurl,
          author: stripHtml(ii.extmetadata?.Artist?.value) || 'neuveden',
          license: lic,
          source: label ? `Wikimedia Commons (${label})` : 'Wikimedia Commons',
        } satisfies Photo,
      ]
    })
}

/**
 * Wikimedia Commons: nejdřív oceněné fotky (Quality / Featured / Valued images),
 * u stromů a keřů pak celkové pohledy (habitus, alej, solitér, podzim), nakonec ostatní.
 * Jen větší soubory (šířka nad 1000 px), bez herbářů a kreseb.
 */
export async function searchCommons(query: string, woody = false): Promise<Photo[]> {
  const q = `"${query}"`
  const searches: [string, number, string?][] = [
    [`${q} filew:>1000 incategory:Quality_images`, 20, 'kvalitní fotka'],
    [`${q} filew:>1000 incategory:Featured_pictures_on_Wikimedia_Commons`, 10, 'vybraná fotka'],
    [`${q} filew:>1000 incategory:Valued_images_sorted_by_promotion_date`, 10, 'ceněná fotka'],
  ]
  if (woody)
    searches.push([
      `${q} filew:>1000 (habitus OR habit OR tree OR Baum OR Allee OR alley OR avenue OR solitary OR park OR autumn OR Herbst) -bark -leaf -leaves -fruit -seed -bud`,
      30,
    ])
  searches.push([`${q} filew:>1000`, 24])
  const res = await Promise.allSettled(searches.map(([s, n, l]) => commonsQuery(s, n, l)))
  const seen = new Set<string>()
  const out: Photo[] = []
  for (const r of res) {
    if (r.status !== 'fulfilled') continue
    for (const ph of r.value) {
      const key = ph.sourceUrl ?? ph.url
      if (seen.has(key)) continue
      seen.add(key)
      out.push(ph)
    }
  }
  // když přísné hledání nic nenajde, zkusit původní volné
  return out.length ? out.slice(0, 60) : commonsQuery(q, 24)
}

interface CommonsInfo {
  url: string
  thumburl?: string
  descriptionurl: string
  extmetadata?: Record<string, { value: string }>
}

/** iNaturalist: fotky taxonu; vynechá fotky bez licence (všechna práva vyhrazena). */
export async function searchINaturalist(query: string): Promise<Photo[]> {
  const t = await (
    await fetch(`https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(query)}&per_page=1`)
  ).json()
  const id = t.results?.[0]?.id
  if (!id) return []
  const d = await (await fetch(`https://api.inaturalist.org/v1/taxa/${id}`)).json()
  const photos = (d.results?.[0]?.taxon_photos ?? []) as {
    photo: { id: number; medium_url: string; license_code: string | null; attribution: string }
  }[]
  return photos
    .filter((tp) => tp.photo.license_code)
    .map((tp) => ({
      id: newId(),
      url: tp.photo.medium_url.replace('/medium.', '/large.'),
      sourceUrl: `https://www.inaturalist.org/photos/${tp.photo.id}`,
      author: tp.photo.attribution.replace(/^\(c\)\s*/i, '').replace(/,.*$/, ''),
      license: tp.photo.license_code!.toUpperCase(),
      source: 'iNaturalist',
    }))
}
