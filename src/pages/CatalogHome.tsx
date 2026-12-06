import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import PhotoImg from '../components/PhotoImg'
import { CATEGORIES, WOODY_CATEGORIES, hasCategory, isWoodyType, lc, plantName, type Plant } from '../data/types'

export interface Section {
  key: string
  label: string
  match: (p: Plant) => boolean
}

const lightIs = (p: Plant, l: string) => p.light.includes(l as never) || (l === 'slunce' && p.light.includes('snasi_slunce'))
const woody = (p: Plant) => isWoodyType(p.type)
const moistIs = (p: Plant, m: 'sucha' | 'cerstva' | 'vlhka') =>
  m === 'sucha'
    ? p.moisture.includes('sucha') || (woody(p) && p.tree?.water === 'malo')
    : m === 'cerstva'
      ? p.moisture.includes('cerstva') || (woody(p) && p.tree?.water === 'stredne')
      : p.moisture.includes('vlhka') || p.moisture.includes('mokra') || (woody(p) && p.tree?.water === 'hodne')

const TYPE_STYLE: Record<string, { tone: string; sub: string }> = {
  't:trvalka': { tone: 'neon', sub: 'kvetoucí i listové' },
  'c:Okrasné trávy': { tone: 'lime', sub: 'struktura po celý rok' },
  't:ker': { tone: 'sage', sub: 'solitéry a živé ploty' },
  't:strom': { tone: 'forest', sub: 'aleje, parky, krajina' },
  'c:Jehličnaté': { tone: 'navy', sub: 'stálezelená kostra' },
  't:popinava': { tone: 'mint', sub: 'pergoly, ploty a fasády' },
  't:jina': { tone: 'ink', sub: 'letničky a další' },
}
/** Barevné schéma malých dlaždic: 'c' = odstíny zelené, 'd' = krémové */
const SCHEME: 'c' | 'd' = 'd'

function Arrow() {
  return (
    <span className="tarrow" aria-hidden>
      <svg viewBox="0 0 24 24" width="18" height="18"><path d="M8 16 16 8M9.5 8H16v6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  )
}

function Avatars({ list }: { list: Plant[] }) {
  const ph = [...list].sort((a, b) => b.updatedAt - a.updatedAt).filter((p) => p.photos[0]).slice(0, 3)
  if (!ph.length) return <span className="tavatars" />
  return (
    <span className="tavatars">
      {ph.map((p) => (
        <span key={p.id} className="tav"><PhotoImg photo={p.photos[0]} /></span>
      ))}
    </span>
  )
}

const druhu = (n: number) => `${n} ${n === 1 ? 'druh' : n >= 2 && n <= 4 ? 'druhy' : 'druhů'}`

const TYPE_SECTIONS: Section[] = [
  { key: 't:trvalka', label: 'Trvalky', match: (p) => p.type === 'trvalka' },
  { key: 't:strom', label: 'Stromy', match: (p) => p.type === 'strom' },
  { key: 't:ker', label: 'Keře', match: (p) => p.type === 'ker' },
  { key: 't:popinava', label: 'Popínavky', match: (p) => p.type === 'popinava' },
  { key: 't:jina', label: 'Ostatní', match: (p) => p.type === 'jina' },
]

const SITE_SECTIONS: Section[] = [
  { key: 'l:slunce', label: 'slunce', match: (p) => lightIs(p, 'slunce') },
  { key: 'l:polostin', label: 'polostín', match: (p) => lightIs(p, 'polostin') },
  { key: 'l:stin', label: 'stín', match: (p) => lightIs(p, 'stin') },
  { key: 'm:sucha', label: 'sucho', match: (p) => moistIs(p, 'sucha') },
  { key: 'm:cerstva', label: 'svěží půda', match: (p) => moistIs(p, 'cerstva') },
  { key: 'm:vlhka', label: 'vlhko', match: (p) => moistIs(p, 'vlhka') },
]

/** Biodiverzitně hodnotné: pro opylovače a zároveň domácí druh nebo vhodná do přírodě blízkých výsadeb. */
export const isBiodiverse = (p: Plant) =>
  (!!p.beeFriendly || hasCategory(p, 'Pro opylovače')) &&
  (!!p.tree?.native || hasCategory(p, 'Domácí druh') || hasCategory(p, 'Přírodě blízké výsadby'))

/** Najde sekci podle klíče z adresy (?k=…). */
export function sectionFor(key: string): Section | undefined {
  if (key.includes('/')) {
    const parts = key.split('/').map(sectionFor)
    if (parts.some((x) => !x)) return undefined
    return { key, label: parts.map((x) => x!.label).join(' · '), match: (p) => parts.every((x) => x!.match(p)) }
  }
  if (key === 'b:bio') return { key, label: '#biodiverzitně hodnotné', match: isBiodiverse }
  if (key === 'vse') return { key, label: 'Všechny rostliny', match: () => true }
  if (key === 'fav') return { key, label: 'Oblíbené', match: (p) => !!p.favorite }
  const s = [...TYPE_SECTIONS, ...SITE_SECTIONS].find((x) => x.key === key)
  if (s) return key.startsWith('l:') || key.startsWith('m:') ? { ...s, label: `Stanoviště: ${s.label}` } : s
  if (key.startsWith('c:')) {
    const c = key.slice(2)
    return { key, label: `#${lc(c)}`, match: (p) => hasCategory(p, c) }
  }
  return undefined
}

const PICKS_ROWS = 2

/** Výběry společné pro trvalky i dřeviny (na hlavní stránce knihovny). */
const SHARED_PICKS: string[] = [
  'Klimastrom',
  ...CATEGORIES.filter((c) => (WOODY_CATEGORIES as readonly string[]).includes(c)),
  'Pro opylovače',
  'Suchomilné rostliny',
]

export type PickItem = { s: Section; n: number; list: Plant[] }

/** Výběry uvnitř typu (Trvalky, Stromy…): kategorie, které rostliny daného typu mají. */
export function typePicks(typeKey: string, plants: Plant[]): PickItem[] {
  const t = sectionFor(typeKey)
  if (!t) return []
  const inType = plants.filter(t.match)
  const counts = new Map<string, number>()
  for (const p of inType) for (const c of p.categories ?? []) counts.set(c, (counts.get(c) ?? 0) + 1)
  return [...counts.entries()]
    .sort((a, b) => (a[0] === 'Klimastrom' ? -1 : b[0] === 'Klimastrom' ? 1 : b[1] - a[1] || a[0].localeCompare(b[0], 'cs')))
    .map(([c, n]) => ({
      s: { ...sectionFor(`${typeKey}/c:${c}`)!, label: `#${lc(c)}` },
      n,
      list: inType.filter((p) => p.categories?.includes(c as never)),
    }))
}

export function PickTiles({ items, open }: { items: PickItem[]; open: (key: string) => void }) {
  const [all, setAll] = useState(false)
  const grid = useRef<HTMLDivElement>(null)
  const [cut, setCut] = useState<{ height: number; hidden: number }>({ height: 0, hidden: 0 })
  useEffect(() => {
    const el = grid.current
    if (!el) return
    const measure = () => {
      const kids = [...el.children] as HTMLElement[]
      if (!kids.length) return
      const tops = [...new Set(kids.map((k) => k.offsetTop))].sort((a, b) => a - b)
      if (tops.length <= PICKS_ROWS) return setCut({ height: 0, hidden: 0 })
      const limit = tops[PICKS_ROWS]
      setCut({ height: limit - tops[0] - 8, hidden: kids.filter((k) => k.offsetTop >= limit).length })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [items.length])
  const collapsed = !all && cut.hidden > 0
  return (
    <>
      <div className={`picktiles${collapsed ? ' collapsed' : ''}`} ref={grid} style={collapsed ? { maxHeight: cut.height } : undefined}>
        {items.map(({ s, n }, i) => (
          <button key={s.key} className={`picktile ${s.key.endsWith('c:Klimastrom') ? 'klima' : s.key === 'b:bio' ? 'bio' : `pk-${i % 5}`}`} onClick={() => open(s.key)}>
            <span className="ptext">
              <span className="plabel">{s.label}</span>
              <span className="pcount">{druhu(n)}</span>
            </span>
          </button>
        ))}
      </div>
      {cut.hidden > 0 && (
        <button className="btn link morepicks" onClick={() => setAll((v) => !v)}>
          {all ? 'Méně' : `Další výběry (${cut.hidden})`}
        </button>
      )}
    </>
  )
}

function SiteIcon({ k }: { k: string }) {
  const c = 'currentColor'
  if (k === 'l:slunce') return <svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="5" fill={c} /><g stroke={c} strokeWidth="2" strokeLinecap="round">{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <line key={a} x1="12" y1="2.5" x2="12" y2="4.5" transform={`rotate(${a} 12 12)`} />)}</g></svg>
  if (k === 'l:polostin') return <svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="7" fill="none" stroke={c} strokeWidth="2" /><path d="M12 5a7 7 0 0 1 0 14z" fill={c} /></svg>
  if (k === 'l:stin') return <svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="7" fill="none" stroke={c} strokeWidth="2" /></svg>
  const n = k === 'm:sucha' ? 1 : k === 'm:cerstva' ? 2 : 3
  return <svg viewBox="0 0 30 24" width="26" height="22">{[0, 1, 2].map((i) => <path key={i} d={`M${5 + i * 10} 5c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8z`} fill={i < n ? c : 'none'} stroke={c} strokeWidth="1.6" />)}</svg>
}

function MiniRow({ title, plants }: { title: string; plants: Plant[] }) {
  if (!plants.length) return null
  return (
    <section className="homesec">
      <h2>{title}</h2>
      <div className="hrow">
        {plants.map((p) => (
          <Link key={p.id} to={`/rostlina/${p.id}`} className="minicard">
            <div className="mthumb">{p.photos[0] ? <PhotoImg photo={p.photos[0]} /> : <span>🌱</span>}</div>
            <strong className="sci">{plantName(p)}</strong>
            {p.czechName && <small>{p.czechName}</small>}
          </Link>
        ))}
      </div>
    </section>
  )
}

export default function CatalogHome({ plants, open }: { plants: Plant[]; open: (key: string) => void }) {
  const types = TYPE_SECTIONS.map((s) => ({ s, list: plants.filter(s.match) })).filter((x) => x.list.length || x.s.key !== 't:jina')
  const picks = SHARED_PICKS.map((c) => {
    const list = plants.filter((p) => hasCategory(p, c))
    return { s: sectionFor(`c:${c}`)!, n: list.length, list }
  })
    .filter((x) => x.n)
    .sort((a, b) => b.n - a.n)
  {
    const bio = plants.filter(isBiodiverse)
    if (bio.length) picks.unshift({ s: sectionFor('b:bio')!, n: bio.length, list: bio })
    const ki = picks.findIndex((x) => x.s.key === 'c:Klimastrom')
    if (ki > 0) picks.unshift(...picks.splice(ki, 1))
  }
  const sites = SITE_SECTIONS.map((s) => ({ s, n: plants.filter(s.match).length }))
  const favs = plants.filter((p) => p.favorite).sort((a, b) => plantName(a).localeCompare(plantName(b), 'cs'))

  return (
    <div className={`cathome sc-${SCHEME}`}>
      <section className="homesec">
        <h2>Podle typu</h2>
        <div className="typetiles">
          {types.map(({ s, list }) => {
            const st = TYPE_STYLE[s.key]
            return (
              <button key={s.key} className={`typetile t-${st.tone}`} onClick={() => open(s.key)}>
                <span className="tcount">{druhu(list.length)}</span>
                <Avatars list={list} />
                <span className="tlabel">{s.label}</span>
                <span className="tsub">{st.sub}</span>
                <Arrow />
              </button>
            )
          })}
          <button className="typetile t-gray plain" onClick={() => open('vse')}>
            <span className="tcount">{druhu(plants.length)}</span>
            <Avatars list={plants} />
            <span className="tlabel">Vše</span>
            <span className="tsub">celá knihovna</span>
            <Arrow />
          </button>
        </div>
      </section>

      <MiniRow title="★ Oblíbené" plants={favs} />

      {picks.length > 0 && (
        <section className="homesec">
          <h2>Výběry</h2>
          <PickTiles items={picks} open={open} />
        </section>
      )}

      <section className="homesec">
        <h2>Podle stanoviště</h2>
        <div className="picktiles">
          {sites.map(({ s, n }) => (
            <button key={s.key} className={`picktile site pk-${s.key.startsWith('l:') ? 1 : 2}`} disabled={!n} onClick={() => open(s.key)}>
              <span className="ptext">
                <span className="plabel">{s.label}</span>
                <span className="pcount">{druhu(n)}</span>
              </span>
              <span className="picon"><SiteIcon k={s.key} /></span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
