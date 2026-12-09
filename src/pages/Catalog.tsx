import Wordmark from '../components/Wordmark'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { useSessionState } from '../components/useSessionState'
import { Link, useNavigationType, useSearchParams } from 'react-router-dom'
import CatalogHome, { PickTiles, sectionFor, typePicks } from './CatalogHome'
import BackFab from '../components/BackFab'
import Chips from '../components/Chips'
import PhotoImg, { PhotoBadge } from '../components/PhotoImg'
import { illustrativeLabel, needsCheck } from '../data/autophoto'
import { db } from '../data/db'
import { heightText } from '../moodboard/data'
import { useIsDark } from '../theme'
import {
  COLOR_SWATCH,
  FLOWER_COLORS,
  LIGHT_LABELS,
  MOISTURE_LABELS,
  MONTHS,
  CATEGORIES,
  categoryTone,
  woodyGroupsFor,
  PLANT_TYPE_LABELS,
  plantName,
  type FlowerColor,
  type Light,
  type Moisture,
  type PlantType,
  type Category,
  lc,
  sortCategories,
  treeSize,
  isWoodyType,
  hasCategory,
  ROLE_LABELS,
  HABITAT_GROUPS,
  habitatsOf,
  type BedRole,
} from '../data/types'

export default function Catalog() {
  const isDark = useIsDark()
  const plants = useLiveQuery(() => db.plants.toArray(), [])
  const navType = useNavigationType()
  // po návratu zpět (z detailu rostliny) zůstane hledání i filtry; nový příchod začíná od začátku
  const [keep] = useState(() => navType === 'POP')
  const [q, setQ] = useSessionState('q', '', keep)
  const [tileSize, setTileSize] = useState<TileSize>(() => (localStorage.getItem('tileSize') as TileSize) || 'l')
  const cycleSize = () => {
    const next: TileSize = tileSize === 'l' ? 'm' : tileSize === 'm' ? 's' : 'l'
    setTileSize(next)
    localStorage.setItem('tileSize', next)
  }
  const [types, setTypes] = useSessionState<PlantType[]>('types', [], keep)
  const [cats, setCats] = useSessionState<Category[]>('cats', [], keep)
  const [light, setLight] = useSessionState<Light[]>('light', [], keep)
  const [moisture, setMoisture] = useSessionState<Moisture[]>('moisture', [], keep)
  const [colors, setColors] = useSessionState<FlowerColor[]>('colors', [], keep)
  const [months, setMonths] = useSessionState<number[]>('months', [], keep)
  const [roles, setRoles] = useSessionState<BedRole[]>('roles', [], keep)
  const [photoF, setPhotoF] = useSessionState<PhotoFilter[]>('photoF', [], keep)
  const [habitats, setHabitats] = useSessionState<string[]>('habitats', [], keep)
  const [showFilters, setShowFilters] = useState(false)
  const [params, setParams] = useSearchParams()
  const sectionKey = params.get('k') ?? ''
  const section = sectionKey ? sectionFor(sectionKey) : undefined
  const sectionType = sectionKey.match(/(?:^|\/)t:([a-z]+)/)?.[1] as PlantType | undefined
  const scope: PlantType[] = sectionType ? [sectionType] : types
  const perennialScope = !scope.length || scope.some((t) => t === 'trvalka' || t === 'jina')
  const woodyScope = !scope.length || scope.some((t) => isWoodyType(t))
  const [sort, setSort] = useSessionState<'name' | 'height' | 'bloom'>('sort', 'name', keep)

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (plants ?? [])
      .filter((p) => !p.deleted)
      .filter((p) => !section || section.match(p))
      .filter(
        (p) =>
          !needle ||
          [plantName(p), p.czechName, ...(p.synonyms ?? [])]
            .filter(Boolean)
            .some((s) => s!.toLowerCase().includes(needle)),
      )
      .filter((p) => !types.length || types.includes(p.type))
      .filter((p) => !cats.length || cats.some((c) => hasCategory(p, c)))
      .filter((p) => !light.length || light.some((l) => p.light.includes(l) || (l === 'slunce' && p.light.includes('snasi_slunce'))))
      .filter((p) => !moisture.length || moisture.some((m) => p.moisture.includes(m)))
      .filter((p) => !colors.length || colors.some((c) => p.flowerColors.includes(c)))
      .filter((p) => !months.length || months.some((m) => p.bloomMonths.includes(m)))
      .filter((p) => !roles.length || roles.some((r) => p.roles?.includes(r)))
      .filter((p) => !habitats.length || matchHabitat(habitatsOf(p), habitats))
      .filter((p) => !photoF.length || photoF.some((f) => photoState(p) === f))
      .sort((a, b) => {
        if (sort === 'height') return heightOf(b) - heightOf(a) || plantName(a).localeCompare(plantName(b), 'cs')
        if (sort === 'bloom') return bloomOf(a) - bloomOf(b) || plantName(a).localeCompare(plantName(b), 'cs')
        return plantName(a).localeCompare(plantName(b), 'cs')
      })
  }, [plants, q, types, cats, light, moisture, colors, months, roles, habitats, photoF, section, sort])

  const activeFilters =
    types.length + cats.length + light.length + moisture.length + colors.length + months.length + roles.length + habitats.length + photoF.length
  const showHome = !section && !q.trim() && activeFilters === 0
  const open = (key: string) => {
    setParams(key ? { k: key } : {})
    window.scrollTo(0, 0)
  }
  const goHome = () => {
    setQ('')
    setTypes([]); setCats([]); setLight([]); setMoisture([]); setColors([]); setMonths([]); setRoles([]); setHabitats([]); setPhotoF([])
    setShowFilters(false)
    open('')
  }

  return (
    <div className="page">
      <div className="apphead">
        <div className="brand">
          <img src={isDark ? './logo-dark.svg' : './logo-light.svg'} alt="" />
          <Wordmark />
        </div>
      </div>
      <header className="pagehead">
        <h1>Knihovna rostlin</h1>
        <Link className="btn primary" to="/rostlina/nova">
          + Přidat
        </Link>
      </header>

      <div className="searchrow">
        <input
          type="search"
          placeholder="Hledat podle názvu…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button className="btn filterbtn" onClick={() => setShowFilters((s) => !s)}>
          Filtry{activeFilters ? ` (${activeFilters})` : ''}
        </button>
      </div>

      {showFilters && (
        <div className="filters">
          {!sectionType && (
            <>
              <label>Typ</label>
              <Chips
                options={Object.keys(PLANT_TYPE_LABELS) as PlantType[]}
                value={types}
                onChange={setTypes}
                label={(o) => PLANT_TYPE_LABELS[o]}
              />
            </>
          )}
          {perennialScope && (
            <>
              <label>Kategorie trvalek</label>
              <Chips options={CATEGORIES} value={cats} onChange={setCats} label={(c) => `#${lc(c)}`}
                    tone={categoryTone} />
            </>
          )}
          {woodyScope && (
            <>
              <label>Kategorie stromů, keřů a popínavých</label>
              {woodyGroupsFor(sectionType && isWoodyType(sectionType) ? sectionType : undefined).map((g) => (
                <div key={g.name} className="catgroup">
                  <small>{g.name}</small>
                  <Chips options={g.items} value={cats} onChange={setCats} label={(c) => `#${lc(c)}`}
                    tone={categoryTone} />
                </div>
              ))}
            </>
          )}
          {perennialScope && (
            <>
              <label>Role v záhonu</label>
              <Chips
                options={Object.keys(ROLE_LABELS) as BedRole[]}
                value={roles}
                onChange={setRoles}
                label={(o) => ROLE_LABELS[o]}
              />
              <label>Stanovištní okruh</label>
              {HABITAT_GROUPS.map((g) => (
                <div key={g.code} className="catgroup">
                  <small>{g.num} {g.name}</small>
                  <Chips
                    options={[g.code, ...g.subs.map((s) => s.code)]}
                    value={habitats}
                    onChange={setHabitats}
                    label={(c) => {
                      if (c === g.code) return g.subs.length ? `${c} · celý okruh` : c
                      const sub = g.subs.find((s) => s.code === c)
                      return `${c} · ${sub?.label ?? ''}`
                    }}
                  />
                </div>
              ))}
            </>
          )}
          <label>Světlo</label>
          <Chips
            options={Object.keys(LIGHT_LABELS) as Light[]}
            value={light}
            onChange={setLight}
            label={(o) => LIGHT_LABELS[o]}
          />
          {perennialScope && (
            <>
              <label>Vlhkost půdy</label>
              <Chips
                options={Object.keys(MOISTURE_LABELS) as Moisture[]}
                value={moisture}
                onChange={setMoisture}
                label={(o) => MOISTURE_LABELS[o]}
              />
            </>
          )}
          <label>Barva květu</label>
          <Chips options={FLOWER_COLORS} value={colors} onChange={setColors} swatch={(c) => COLOR_SWATCH[c]} />
          <label>Kvete v měsíci</label>
          <Chips
            options={[3, 4, 5, 6, 7, 8, 9, 10, 11]}
            value={months}
            onChange={setMonths}
            label={(m) => MONTHS[m - 1]}
          />
          <label>Fotka</label>
          <Chips options={Object.keys(PHOTO_FILTERS) as PhotoFilter[]} value={photoF} onChange={setPhotoF} label={(o) => PHOTO_FILTERS[o]} />
          {activeFilters > 0 && (
            <button
              className="btn link"
              onClick={() => {
                setTypes([]); setCats([]); setLight([]); setMoisture([]); setColors([]); setMonths([]); setRoles([]); setHabitats([]); setPhotoF([])
              }}
            >
              Zrušit filtry
            </button>
          )}
        </div>
      )}

      {plants && showHome && plants.some((p) => !p.deleted) && (
        <CatalogHome plants={plants.filter((p) => !p.deleted)} open={open} />
      )}

      {plants && !showHome && (
        <div className="crumbs">
          <h2>
            {section?.label ?? (q.trim() ? `Hledání „${q.trim()}“` : 'Filtrované rostliny')}{' '}
            <span className="pcount">{list.length}</span>
          </h2>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Řazení">
            <option value="name">abecedně</option>
            <option value="height">podle výšky</option>
            <option value="bloom">podle kvetení</option>
          </select>
        </div>
      )}

      {plants && section && /^t:[a-z]+$/.test(sectionKey) && (() => {
        const items = typePicks(sectionKey, plants.filter((p) => !p.deleted))
        return items.length ? (
          <section className="homesec typepicks sc-d">
            <h2>Výběry</h2>
            <PickTiles items={items} open={open} />
          </section>
        ) : null
      })()}

      {plants && (!showHome || !plants.some((p) => !p.deleted)) && list.length === 0 && (
        <p className="empty">
          {plants.length ? 'Žádná rostlina neodpovídá filtrům.' : 'Knihovna je zatím prázdná. Přidej první rostlinu.'}
        </p>
      )}

      {(showFilters || !showHome) && (
        <BackFab
          onClick={() => {
            if (showFilters) setShowFilters(false)
            else if (section) window.history.back()
            else goHome()
          }}
        />
      )}

      {!showHome && !showFilters && (
        <button className="backfab sizefab" onClick={cycleSize} aria-label="Velikost karet" title="Velikost karet">
          <SizeIcon size={tileSize} />
        </button>
      )}

      {!showHome && <div className={`grid plantgrid size-${tileSize}`}>
        {list.map((p) => {
          const ph = p.photos[0]
          return (
            <Link key={p.id} to={`/rostlina/${p.id}`} className="card tile">
              {p.favorite && <span className="favstar">★</span>}
              <div className="thumb">
                {ph ? <PhotoImg photo={ph} /> : <span>🌱</span>}
                <PhotoBadge plant={p} photo={ph} />
              </div>
              <div className="cardbody">
                <strong className="sci">{plantName(p)}</strong>
                {(p.czechName || treeSize(p)) && (
                  <span className="cz">{[p.czechName, treeSize(p) && `(${treeSize(p)})`].filter(Boolean).join(' ')}</span>
                )}
                {tileSize === 'l' && !!p.categories?.length && (
                  <span className="tags">
                    {sortCategories(p.categories).slice(0, 4).map((c) => (
                      <span key={c} className={`tag ${categoryTone(c)}`}>#{lc(c)}</span>
                    ))}
                    {p.categories.length > 4 && (
                      <span className="tag more" title={p.categories.slice(4).map((c) => `#${lc(c)}`).join(' ')}>…</span>
                    )}
                  </span>
                )}
                {tileSize !== 's' && <span className="meta">
                  {p.flowerColors.slice(0, 4).map((c) => (
                    <i key={c} className="swatch" style={{ background: COLOR_SWATCH[c] }} />
                  ))}
                  {p.bloomMonths.length > 0 &&
                    ` ${[...new Set([Math.min(...p.bloomMonths), Math.max(...p.bloomMonths)])].map((m) => MONTHS[m - 1]).join('–')}`}
                  {heightText(p) && ` · ${heightText(p)}`}
                </span>}
              </div>
            </Link>
          )
        })}
      </div>}
    </div>
  )
}

function heightOf(p: { heightCm?: { min?: number; max?: number }; tree?: { heightM?: { min?: number; max?: number } } }) {
  if (p.tree?.heightM) return (p.tree.heightM.max ?? p.tree.heightM.min ?? 0) * 100
  return p.heightCm?.max ?? p.heightCm?.min ?? 0
}

function bloomOf(p: { bloomMonths: number[] }) {
  return p.bloomMonths.length ? Math.min(...p.bloomMonths) : 99
}

/** Okruh (např. B) zahrnuje všechny podokruhy (B1–B3); podokruh vyhovuje i rostlině označené jen celým okruhem. */
function matchHabitat(plant: string[], wanted: string[]) {
  return wanted.some((w) => {
    const g = HABITAT_GROUPS.find((x) => x.code === w)
    if (g) return plant.includes(w) || g.subs.some((s) => plant.includes(s.code))
    const base = w.replace(/\d+$/, '')
    return plant.includes(w) || (base !== w && plant.includes(base))
  })
}

const PHOTO_FILTERS = {
  presna: 'přesná fotka',
  ilustracni: 'ilustrační fotka',
  kontrola: 'ke kontrole',
  bez: 'bez fotky',
} as const
type PhotoFilter = keyof typeof PHOTO_FILTERS

function photoState(p: { photos: import('../data/types').Photo[]; cultivar?: string; species?: string }): PhotoFilter {
  const ph = p.photos[0]
  if (!ph) return 'bez'
  if (needsCheck(ph)) return 'kontrola'
  if (illustrativeLabel(p, ph)) return 'ilustracni'
  return 'presna'
}

type TileSize = 'l' | 'm' | 's'

/** Ikona aktuální velikosti karet: 1, 4 nebo 9 políček. */
function SizeIcon({ size }: { size: TileSize }) {
  const n = size === 'l' ? 1 : size === 'm' ? 2 : 3
  const g = 2
  const c = (20 - g * (n - 1)) / n
  const cells = []
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      cells.push(<rect key={`${i}-${j}`} x={2 + j * (c + g)} y={2 + i * (c + g)} width={c} height={c} rx={n === 1 ? 3 : 1.5} fill="currentColor" />)
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      {cells}
    </svg>
  )
}
