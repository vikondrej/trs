import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Chips from '../components/Chips'
import PhotoImg from '../components/PhotoImg'
import { db } from '../data/db'
import {
  COLOR_SWATCH,
  FLOWER_COLORS,
  LIGHT_LABELS,
  MOISTURE_LABELS,
  MONTHS,
  CATEGORIES,
  categoryTone,
  WOODY_CATEGORY_GROUPS,
  PLANT_TYPE_LABELS,
  plantName,
  type FlowerColor,
  type Light,
  type Moisture,
  type PlantType,
  type Category,
} from '../data/types'

export default function Catalog() {
  const plants = useLiveQuery(() => db.plants.toArray(), [])
  const [q, setQ] = useState('')
  const [types, setTypes] = useState<PlantType[]>([])
  const [cats, setCats] = useState<Category[]>([])
  const [light, setLight] = useState<Light[]>([])
  const [moisture, setMoisture] = useState<Moisture[]>([])
  const [colors, setColors] = useState<FlowerColor[]>([])
  const [months, setMonths] = useState<number[]>([])
  const [showFilters, setShowFilters] = useState(false)

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (plants ?? [])
      .filter((p) => !p.deleted)
      .filter(
        (p) =>
          !needle ||
          [plantName(p), p.czechName, ...(p.synonyms ?? [])]
            .filter(Boolean)
            .some((s) => s!.toLowerCase().includes(needle)),
      )
      .filter((p) => !types.length || types.includes(p.type))
      .filter((p) => !cats.length || cats.some((c) => p.categories?.includes(c)))
      .filter((p) => !light.length || light.some((l) => p.light.includes(l)))
      .filter((p) => !moisture.length || moisture.some((m) => p.moisture.includes(m)))
      .filter((p) => !colors.length || colors.some((c) => p.flowerColors.includes(c)))
      .filter((p) => !months.length || months.some((m) => p.bloomMonths.includes(m)))
      .sort((a, b) => plantName(a).localeCompare(plantName(b), 'cs'))
  }, [plants, q, types, cats, light, moisture, colors, months])

  const activeFilters =
    types.length + cats.length + light.length + moisture.length + colors.length + months.length

  return (
    <div className="page">
      <header className="pagehead">
        <div className="brand">
          <picture>
            <source srcSet="./logo-dark.svg" media="(prefers-color-scheme: dark)" />
            <img src="./logo-light.svg" alt="" />
          </picture>
          <h1>Katalog rostlin</h1>
        </div>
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
        <button className="btn" onClick={() => setShowFilters((s) => !s)}>
          Filtry{activeFilters ? ` (${activeFilters})` : ''}
        </button>
      </div>

      {showFilters && (
        <div className="filters">
          <label>Typ</label>
          <Chips
            options={Object.keys(PLANT_TYPE_LABELS) as PlantType[]}
            value={types}
            onChange={setTypes}
            label={(o) => PLANT_TYPE_LABELS[o]}
          />
          {(!types.length || types.some((t) => t === 'trvalka' || t === 'jina')) && (
            <>
              <label>Kategorie trvalek</label>
              <Chips options={CATEGORIES} value={cats} onChange={setCats} label={(c) => `#${c}`}
                    tone={categoryTone} />
            </>
          )}
          {(!types.length || types.some((t) => t === 'strom' || t === 'ker')) && (
            <>
              <label>Kategorie stromů a keřů</label>
              {WOODY_CATEGORY_GROUPS.map((g) => (
                <div key={g.name} className="catgroup">
                  <small>{g.name}</small>
                  <Chips options={g.items as readonly Category[]} value={cats} onChange={setCats} label={(c) => `#${c}`}
                    tone={categoryTone} />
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
          <label>Vlhkost půdy</label>
          <Chips
            options={Object.keys(MOISTURE_LABELS) as Moisture[]}
            value={moisture}
            onChange={setMoisture}
            label={(o) => MOISTURE_LABELS[o]}
          />
          <label>Barva květu</label>
          <Chips options={FLOWER_COLORS} value={colors} onChange={setColors} swatch={(c) => COLOR_SWATCH[c]} />
          <label>Kvete v měsíci</label>
          <Chips
            options={[3, 4, 5, 6, 7, 8, 9, 10, 11]}
            value={months}
            onChange={setMonths}
            label={(m) => MONTHS[m - 1]}
          />
          {activeFilters > 0 && (
            <button
              className="btn link"
              onClick={() => {
                setTypes([]); setCats([]); setLight([]); setMoisture([]); setColors([]); setMonths([])
              }}
            >
              Zrušit filtry
            </button>
          )}
        </div>
      )}

      {plants && list.length === 0 && (
        <p className="empty">
          {plants.length ? 'Žádná rostlina neodpovídá filtrům.' : 'Katalog je zatím prázdný. Přidej první rostlinu.'}
        </p>
      )}

      <div className="grid">
        {list.map((p) => {
          const ph = p.photos[0]
          return (
            <Link key={p.id} to={`/rostlina/${p.id}`} className="card">
              <div className="thumb">
                {ph ? <PhotoImg photo={ph} /> : <span>🌱</span>}
              </div>
              <div className="cardbody">
                <strong className="sci">{plantName(p)}</strong>
                {p.czechName && <span className="cz">{p.czechName}</span>}
                {!!p.categories?.length && (
                  <span className="tags">
                    {p.categories.map((c) => (
                      <span key={c} className={`tag ${categoryTone(c)}`}>#{c}</span>
                    ))}
                  </span>
                )}
                <span className="meta">
                  {p.flowerColors.slice(0, 4).map((c) => (
                    <i key={c} className="swatch" style={{ background: COLOR_SWATCH[c] }} />
                  ))}
                  {p.bloomMonths.length > 0 &&
                    ` ${MONTHS[Math.min(...p.bloomMonths) - 1]}–${MONTHS[Math.max(...p.bloomMonths) - 1]}`}
                  {p.heightCm?.max && ` · ${p.heightCm.max} cm`}
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
