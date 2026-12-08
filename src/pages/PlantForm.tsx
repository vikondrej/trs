import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Chips from '../components/Chips'
import PhotoImg, { Attribution } from '../components/PhotoImg'
import { db, newId, savePlant } from '../data/db'
import { lookupNames, searchCommons, searchINaturalist, type NameHit } from '../data/lookup'
import {
  COLOR_SWATCH,
  FLOWER_COLORS,
  LIGHT_LABELS,
  MOISTURE_LABELS,
  MONTHS,
  CATEGORIES,
  categoryTone,
  woodyGroupsFor,
  CLIMBING_LABELS,
  type Climbing,
  categoriesFor,
  PLANT_TYPE_LABELS,
  ROLE_LABELS,
  SUITABILITY_LABELS,
  plantName,
  type BedRole,
  type Light,
  type Moisture,
  type Photo,
  type Plant,
  type PlantType,
  type Suitability,
  normalizePlant,
  type TreeTraits,
  lc,
  SOIL_TYPES,
  WATER_LABELS,
  type Water,
  treeSize,
  LIFESPAN_LABELS,
  type Lifespan,
  isWoodyType,
  suitabilityFor,
  HABITAT_GROUPS,
  HABITAT_CODES,
  habitatsOf,
} from '../data/types'

const empty = (): Plant => ({
  id: newId(),
  updatedAt: Date.now(),
  type: 'trvalka',
  categories: [],
  genus: '',
  flowerColors: [],
  bloomMonths: [],
  light: [],
  moisture: [],
  roles: [],
  photos: [],
  sources: [],
})

const num = (v: string) => (v === '' ? undefined : Number(v.replace(',', '.')))

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={wide ? 'field wide' : 'field'}>
      <span>{label}</span>
      {children}
    </label>
  )
}

function SuitSelect({ value, onChange }: { value?: Suitability; onChange: (v?: Suitability) => void }) {
  return (
    <select value={value ?? ''} onChange={(e) => onChange((e.target.value || undefined) as Suitability)}>
      <option value="">—</option>
      {(Object.keys(SUITABILITY_LABELS) as Suitability[]).map((s) => (
        <option key={s} value={s}>
          {SUITABILITY_LABELS[s]}
        </option>
      ))}
    </select>
  )
}

export default function PlantForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const [p, setP] = useState<Plant | null>(id ? null : empty())

  useEffect(() => {
    if (id) db.plants.get(id).then((x) => setP(x ? normalizePlant(x) : empty()))
  }, [id])

  // dohledání názvu
  const [nameQ, setNameQ] = useState('')
  const [hits, setHits] = useState<NameHit[] | null>(null)
  const [busy, setBusy] = useState('')
  // fotky
  const [photoHits, setPhotoHits] = useState<Photo[] | null>(null)

  if (!p) return <div className="page">Načítám…</div>

  const set = <K extends keyof Plant>(k: K, v: Plant[K]) => setP({ ...p, [k]: v })
  const setTree = <K extends keyof TreeTraits>(k: K, v: TreeTraits[K]) =>
    setP({ ...p, tree: { ...p.tree, [k]: v } })
  const isWoody = isWoodyType(p.type)

  async function findNames() {
    setBusy('names')
    try {
      setHits(await lookupNames(nameQ || plantName(p!)))
    } catch {
      alert('Dohledání se nepovedlo. Jsi připojený k internetu?')
    } finally {
      setBusy('')
    }
  }

  function applyHit(h: NameHit) {
    const [genus, ...rest] = h.scientific.split(' ')
    setP({
      ...p!,
      genus,
      species: rest.join(' ') || p!.species,
      czechName: p!.czechName || h.czechName,
      sources: [
        ...p!.sources.filter((s) => !s.url?.includes('wikidata.org')),
        { title: 'Wikidata', url: `https://www.wikidata.org/wiki/${h.qid}`, date: new Date().toISOString().slice(0, 10) },
      ],
    })
    setHits(null)
  }

  async function findPhotos() {
    const q = [p!.genus, p!.species, p!.cultivar].filter(Boolean).join(' ')
    if (!q) return alert('Nejdřív vyplň vědecký název.')
    setBusy('photos')
    try {
      const [c, i] = await Promise.allSettled([searchCommons(q, isWoodyType(p!.type)), searchINaturalist([p!.genus, p!.species].filter(Boolean).join(' '))])
      setPhotoHits([...(c.status === 'fulfilled' ? c.value : []), ...(i.status === 'fulfilled' ? i.value : [])])
    } finally {
      setBusy('')
    }
  }

  function addOwnPhoto(files: FileList | null) {
    if (!files) return
    const added: Photo[] = Array.from(files).map((f) => ({
      id: newId(),
      url: '',
      blob: f,
      author: 'vlastní fotka',
      source: 'vlastní',
    }))
    set('photos', [...p!.photos, ...added])
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!p!.genus.trim()) return alert('Vyplň aspoň rod.')
    await savePlant(p!)
    nav(`/rostlina/${p!.id}`, { replace: true })
  }

  return (
    <form className="page form" onSubmit={submit}>
      <header className="pagehead">
        <h1>{id ? 'Upravit rostlinu' : 'Nová rostlina'}</h1>
        <div>
          <button type="button" className="btn" onClick={() => nav(-1)}>
            Zrušit
          </button>{' '}
          <button className="btn primary">Uložit</button>
        </div>
      </header>

      <section>
        <h2>Název</h2>
        <div className="searchrow">
          <input
            placeholder="Dohledat název (česky nebo latinsky)…"
            value={nameQ}
            onChange={(e) => setNameQ(e.target.value)}
          />
          <button type="button" className="btn" onClick={findNames} disabled={busy === 'names'}>
            {busy === 'names' ? 'Hledám…' : 'Dohledat'}
          </button>
        </div>
        {hits && (
          <ul className="hits">
            {hits.length === 0 && <li>Nic nenalezeno.</li>}
            {hits.map((h) => (
              <li key={h.qid}>
                <button type="button" onClick={() => applyHit(h)}>
                  <em>{h.scientific}</em> {h.czechName && `– ${h.czechName}`}{' '}
                  <small>{h.description}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="fields">
          <Field label="Typ">
            <select
              value={p.type}
              onChange={(e) => {
                const t = e.target.value as PlantType
                // kategorie, které k novému typu nepatří, se odeberou
                const allowed = categoriesFor(t)
                setP({ ...p, type: t, categories: (p.categories ?? []).filter((c) => allowed.includes(c)) })
              }}
            >
              {(Object.keys(PLANT_TYPE_LABELS) as PlantType[]).map((t) => (
                <option key={t} value={t}>
                  {PLANT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </Field>
          <div className="field wide">
            <span>Kategorie</span>
            {isWoody ? (
              woodyGroupsFor(p.type).map((g) => (
                <div key={g.name} className="catgroup">
                  <small>{g.name}</small>
                  <Chips
                    options={g.items}
                    value={p.categories ?? []}
                    onChange={(v) => set('categories', v)}
                    label={(c) => `#${lc(c)}`}
                    tone={categoryTone}
                  />
                </div>
              ))
            ) : (
              <Chips
                options={CATEGORIES}
                value={p.categories ?? []}
                onChange={(v) => set('categories', v)}
                label={(c) => `#${lc(c)}`}
                    tone={categoryTone}
              />
            )}
          </div>
          <Field label="Rod *">
            <input value={p.genus} onChange={(e) => set('genus', e.target.value)} placeholder="Salvia" />
          </Field>
          <Field label="Druh">
            <input value={p.species ?? ''} onChange={(e) => set('species', e.target.value)} placeholder="nemorosa" />
          </Field>
          <Field label="Kultivar">
            <input value={p.cultivar ?? ''} onChange={(e) => set('cultivar', e.target.value)} placeholder="Caradonna" />
          </Field>
          <Field label="Český název">
            <input value={p.czechName ?? ''} onChange={(e) => set('czechName', e.target.value)} />
          </Field>
          <Field label="Čeleď">
            <input value={p.family ?? ''} onChange={(e) => set('family', e.target.value)} />
          </Field>
          <Field label="Synonyma (oddělit čárkou)" wide>
            <input
              value={(p.synonyms ?? []).join(', ')}
              onChange={(e) => set('synonyms', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
            />
          </Field>
        </div>
      </section>

      <section>
        <h2>Fotky</h2>
        <div className="photos">
          {p.photos.map((ph) => (
            <figure key={ph.id}>
              <PhotoImg photo={ph} />
              <Attribution photo={ph} />
              <button type="button" className="remove" onClick={() => set('photos', p.photos.filter((x) => x.id !== ph.id))}>
                ×
              </button>
            </figure>
          ))}
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={findPhotos} disabled={busy === 'photos'}>
            {busy === 'photos' ? 'Hledám…' : 'Najít fotky (Commons, iNaturalist)'}
          </button>
          <label className="btn">
            Vlastní fotka
            <input type="file" accept="image/*" multiple hidden onChange={(e) => addOwnPhoto(e.target.files)} />
          </label>
        </div>
        {photoHits && (
          <div className="photos pick">
            {photoHits.length === 0 && <p>Nic nenalezeno.</p>}
            {photoHits.map((ph) => (
              <figure key={ph.id}>
                <button
                  type="button"
                  onClick={() => {
                    set('photos', [...p.photos, ph])
                    setPhotoHits(photoHits.filter((x) => x.id !== ph.id))
                  }}
                >
                  <PhotoImg photo={ph} />
                </button>
                <Attribution photo={ph} />
              </figure>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2>Rozměry a květ</h2>
        {isWoody ? (
          <div className="fields">
            <Field label={p.type === 'popinava' ? 'Délka výhonů od (m)' : 'Výška od (m)'}>
              <input inputMode="decimal" value={p.tree?.heightM?.min ?? ''} onChange={(e) => setTree('heightM', { ...p.tree?.heightM, min: num(e.target.value) })} />
            </Field>
            <Field label="do (m)">
              <input inputMode="decimal" value={p.tree?.heightM?.max ?? ''} onChange={(e) => setTree('heightM', { ...p.tree?.heightM, max: num(e.target.value) })} />
            </Field>
            <Field label={p.type === 'strom' ? 'Šířka koruny od (m)' : 'Šířka od (m)'}>
              <input inputMode="decimal" value={p.tree?.widthM?.min ?? ''} onChange={(e) => setTree('widthM', { ...p.tree?.widthM, min: num(e.target.value) })} />
            </Field>
            <Field label="do (m)">
              <input inputMode="decimal" value={p.tree?.widthM?.max ?? ''} onChange={(e) => setTree('widthM', { ...p.tree?.widthM, max: num(e.target.value) })} />
            </Field>
            <Field label="Roční přírůstek od (cm)">
              <input inputMode="decimal" value={p.tree?.growthCm?.min ?? ''} onChange={(e) => setTree('growthCm', { ...p.tree?.growthCm, min: num(e.target.value) })} />
            </Field>
            <Field label="do (cm)">
              <input inputMode="decimal" value={p.tree?.growthCm?.max ?? ''} onChange={(e) => setTree('growthCm', { ...p.tree?.growthCm, max: num(e.target.value) })} />
            </Field>
            {p.type === 'ker' && (
              <Field label="Spon na živý plot (ks/m)">
                <input inputMode="decimal" value={p.tree?.hedgePerM ?? ''} onChange={(e) => setTree('hedgePerM', num(e.target.value))} />
              </Field>
            )}
            {p.type !== 'strom' && (
              <Field label="Spon na plochu (ks/m²)">
                <input inputMode="decimal" value={p.perM2 ?? ''} onChange={(e) => set('perM2', num(e.target.value))} />
              </Field>
            )}
          </div>
        ) : (
          <div className="fields">
            <Field label="Výška v květu od (cm)">
              <input inputMode="decimal" value={p.heightCm?.min ?? ''} onChange={(e) => set('heightCm', { ...p.heightCm, min: num(e.target.value) })} />
            </Field>
            <Field label="do (cm)">
              <input inputMode="decimal" value={p.heightCm?.max ?? ''} onChange={(e) => set('heightCm', { ...p.heightCm, max: num(e.target.value) })} />
            </Field>
            <Field label="Šířka trsu (cm)">
              <input inputMode="decimal" value={p.widthCm ?? ''} onChange={(e) => set('widthCm', num(e.target.value))} />
            </Field>
            <Field label="Spon (ks/m²)">
              <input inputMode="decimal" value={p.perM2 ?? ''} onChange={(e) => set('perM2', num(e.target.value))} />
            </Field>
          </div>
        )}
        {isWoody && p.type === 'strom' && (
          <p className="sizehint">
            Velikost: <strong>{treeSize(p) ?? '—'}</strong>
            <small> (doplní se podle výšky a šířky koruny: malý do 8 m / 6 m, střední 8–16 m / 6–10 m, velký nad 16 m / 10 m)</small>
          </p>
        )}
        <span className="lbl">Barva květu</span>
        <Chips options={FLOWER_COLORS} value={p.flowerColors} onChange={(v) => set('flowerColors', v)} swatch={(c) => COLOR_SWATCH[c]} />
        <span className="lbl">Měsíce kvetení</span>
        <Chips options={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]} value={p.bloomMonths} onChange={(v) => set('bloomMonths', v.sort((a, b) => a - b))} label={(m) => MONTHS[m - 1]} />
        <div className="checks">
          {!isWoody && <label><input type="checkbox" checked={!!p.reblooms} onChange={(e) => set('reblooms', e.target.checked)} /> remontuje</label>}
          <label><input type="checkbox" checked={!!p.scent} onChange={(e) => set('scent', e.target.checked)} /> voní</label>
          <label><input type="checkbox" checked={!!p.evergreen} onChange={(e) => set('evergreen', e.target.checked)} /> stálezelená</label>
          <label><input type="checkbox" checked={!!p.winterInterest} onChange={(e) => set('winterInterest', e.target.checked)} /> zimní aspekt</label>
        </div>
      </section>

      <section>
        <h2>Stanoviště</h2>
        <span className="lbl">{isWoody ? 'Světlo' : 'Nároky na světlo'}</span>
        <Chips options={Object.keys(LIGHT_LABELS) as Light[]} value={p.light} onChange={(v) => set('light', v)} label={(o) => LIGHT_LABELS[o]} />
        {!isWoody && (
          <>
            <span className="lbl">Stanovištní okruh (Lebensbereich)</span>
            {HABITAT_GROUPS.map((g) => (
              <div key={g.code} className="catgroup">
                <small>{g.num} {g.name} – {g.code}{g.desc ? ` (${g.desc})` : ''}</small>
                <Chips
                  options={[g.code, ...g.subs.map((s) => s.code)]}
                  value={habitatsOf(p)}
                  onChange={(v) => setP({ ...p, habitats: HABITAT_CODES.filter((c) => v.includes(c)), habitatCodes: undefined })}
                  label={(c) => {
                    const s = g.subs.find((x) => x.code === c)
                    return s && s.label !== c ? `${c} · ${s.label}` : c
                  }}
                />
              </div>
            ))}
            {habitatsOf(p).some((c) => HABITAT_GROUPS.some((g) => g.subs.some((s) => s.code === c && s.desc))) && (
              <ul className="habdesc">
                {HABITAT_GROUPS.flatMap((g) => g.subs)
                  .filter((s) => s.desc && habitatsOf(p).includes(s.code))
                  .map((s) => (
                    <li key={s.code}><b>{s.code}</b> – {s.desc}</li>
                  ))}
              </ul>
            )}
          </>
        )}
        {isWoody ? (
          <>
            <span className="lbl">Zálivka</span>
            <Chips
              options={Object.keys(WATER_LABELS) as Water[]}
              value={p.tree?.water ? [p.tree.water] : []}
              onChange={(v) => setTree('water', v.filter((x) => x !== p.tree?.water)[0])}
              label={(o) => WATER_LABELS[o]}
            />
            <span className="lbl">Typ půdy</span>
            <Chips options={SOIL_TYPES} value={p.tree?.soils ?? []} onChange={(v) => setTree('soils', v)} />
          </>
        ) : (
          <>
            <span className="lbl">Vlhkost půdy</span>
            <Chips options={Object.keys(MOISTURE_LABELS) as Moisture[]} value={p.moisture} onChange={(v) => set('moisture', v)} label={(o) => MOISTURE_LABELS[o]} />
          </>
        )}
        <div className="fields">
          <Field label={isWoody ? 'Půda – poznámka' : 'Půda'}>
            <input value={p.soil ?? ''} onChange={(e) => set('soil', e.target.value)} placeholder="propustná, hlinitá…" />
          </Field>
          <Field label="pH">
            <input value={p.ph ?? ''} onChange={(e) => set('ph', e.target.value)} placeholder="neutrální až zásadité" />
          </Field>
          <Field label="Mrazuvzdornost (USDA)">
            <input inputMode="numeric" value={p.usdaZone ?? ''} onChange={(e) => set('usdaZone', num(e.target.value))} />
          </Field>
        </div>
      </section>

      {!isWoody && (
        <section>
          <h2>Role v záhonu</h2>
          <Chips options={Object.keys(ROLE_LABELS) as BedRole[]} value={p.roles} onChange={(v) => set('roles', v)} label={(o) => ROLE_LABELS[o]} />
          <div className="fields">
            <Field label="Habitus">
              <input value={p.habit ?? ''} onChange={(e) => set('habit', e.target.value)} placeholder="vzpřímený, trsnatý…" />
            </Field>
            <Field label="Barva listu">
              <input value={p.leafColor ?? ''} onChange={(e) => set('leafColor', e.target.value)} />
            </Field>
          </div>
        </section>
      )}

      {isWoody && (
        <section>
          <h2>{p.type === 'popinava' ? 'Popínavka' : p.type === 'ker' ? 'Keř' : 'Strom'}</h2>
          <div className="fields">
            {p.type === 'popinava' ? (
              <>
                <Field label="Způsob pnutí">
                  <select value={p.tree?.climbing ?? ''} onChange={(e) => setTree('climbing', (e.target.value || undefined) as Climbing)}>
                    <option value="">—</option>
                    {(Object.keys(CLIMBING_LABELS) as Climbing[]).map((k) => (
                      <option key={k} value={k}>{CLIMBING_LABELS[k]}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Potřebuje oporu">
                  <select value={p.tree?.needsSupport == null ? '' : p.tree.needsSupport ? 'ano' : 'ne'} onChange={(e) => setTree('needsSupport', e.target.value === '' ? undefined : e.target.value === 'ano')}>
                    <option value="">—</option>
                    <option value="ano">ano</option>
                    <option value="ne">ne</option>
                  </select>
                </Field>
              </>
            ) : (
              <Field label={p.type === 'ker' ? 'Tvar' : 'Tvar koruny'}>
                <input value={p.tree?.crownShape ?? ''} onChange={(e) => setTree('crownShape', e.target.value)} />
              </Field>
            )}
            <Field label="Rychlost růstu">
              <select value={p.tree?.growthRate ?? ''} onChange={(e) => setTree('growthRate', (e.target.value || undefined) as TreeTraits['growthRate'])}>
                <option value="">—</option>
                <option value="pomaly">pomalý</option>
                <option value="stredni">střední</option>
                <option value="rychly">rychlý</option>
              </select>
            </Field>
            <Field label="Životnost">
              <select value={p.tree?.lifespan ?? ''} onChange={(e) => setTree('lifespan', (e.target.value || undefined) as Lifespan)}>
                <option value="">—</option>
                {(Object.keys(LIFESPAN_LABELS) as Lifespan[]).map((k) => (
                  <option key={k} value={k}>{LIFESPAN_LABELS[k]}</option>
                ))}
              </select>
            </Field>
          </div>
          <span className="lbl">Vhodnost použití</span>
          <div className="fields">
            {(
              [
                ['stromoradi', 'Stromořadí'],
                ['ulice', 'Ulice (zpevněné plochy, sůl)'],
                ['parky', 'Parky a veřejná zeleň'],
                ['krajina', 'Volná krajina'],
                ['zahrada', 'Zahrada'],
              ] as const
            ).filter(([k]) => suitabilityFor(p.type).includes(k)).map(([k, l]) => (
              <Field key={k} label={l}>
                <SuitSelect value={p.tree?.suitability?.[k]} onChange={(v) => setTree('suitability', { ...p.tree?.suitability, [k]: v })} />
              </Field>
            ))}
          </div>
          <span className="lbl">Odolnost vůči klimatu</span>
          <div className="fields">
            {(
              [
                ['sucho', 'Sucho'],
                ['horko', 'Horko'],
                ['mestskeKlima', 'Městské klima'],
              ] as const
            ).map(([k, l]) => (
              <Field key={k} label={l}>
                <SuitSelect value={p.tree?.climate?.[k]} onChange={(v) => setTree('climate', { ...p.tree?.climate, [k]: v })} />
              </Field>
            ))}
            <Field label="Zdroj hodnocení">
              <input value={p.tree?.climate?.zdrojHodnoceni ?? ''} onChange={(e) => setTree('climate', { ...p.tree?.climate, zdrojHodnoceni: e.target.value })} placeholder="např. GALK, Klimabaumliste" />
            </Field>
            <Field label="Kořenový systém">
              <input value={p.tree?.roots ?? ''} onChange={(e) => setTree('roots', e.target.value)} />
            </Field>
          </div>
          <div className="checks">
            {p.type === 'strom' && <label><input type="checkbox" checked={!!p.tree?.climate?.klimastrom} onChange={(e) => setTree('climate', { ...p.tree?.climate, klimastrom: e.target.checked })} /> klimastrom</label>}
            <label><input type="checkbox" checked={!!p.tree?.native} onChange={(e) => setTree('native', e.target.checked)} /> původní v ČR</label>
            <label><input type="checkbox" checked={!!p.tree?.fruitsMess} onChange={(e) => setTree('fruitsMess', e.target.checked)} /> padající plody</label>
            <label><input type="checkbox" checked={!!p.tree?.pollenAllergen} onChange={(e) => setTree('pollenAllergen', e.target.checked)} /> alergenní pyl</label>
          </div>
        </section>
      )}

      <section>
        <h2>Další</h2>
        <div className="checks">
          <label><input type="checkbox" checked={!!p.beeFriendly} onChange={(e) => set('beeFriendly', e.target.checked)} /> včelařsky cenná</label>
          <label><input type="checkbox" checked={!!p.toxic} onChange={(e) => set('toxic', e.target.checked)} /> jedovatá</label>
          <label><input type="checkbox" checked={!!p.invasive} onChange={(e) => set('invasive', e.target.checked)} /> invazní</label>
          {isWoody && <label><input type="checkbox" checked={!!p.dioecious} onChange={(e) => set('dioecious', e.target.checked)} /> dvoudomá (na plody samčí i samičí rostlina)</label>}
        </div>
        <div className="fields">
          <Field label="Použití" wide>
            <input value={p.uses ?? ''} onChange={(e) => set('uses', e.target.value)} placeholder="k řezu, štěrkový záhon…" />
          </Field>
          <Field label="Choroby a škůdci" wide>
            <input value={p.pests ?? ''} onChange={(e) => set('pests', e.target.value)} />
          </Field>
          <Field label="Štítky (oddělit čárkou)" wide>
            <input value={(p.tags ?? []).join(', ')} onChange={(e) => set('tags', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} />
          </Field>
          <Field label="Poznámky" wide>
            <textarea rows={4} value={p.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
          </Field>
        </div>
      </section>

      <section>
        <h2>Zdroje informací</h2>
        {p.sources.map((s, i) => (
          <div className="fields source" key={i}>
            <Field label="Název">
              <input value={s.title} onChange={(e) => set('sources', p.sources.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
            </Field>
            <Field label="Odkaz">
              <input type="url" value={s.url ?? ''} onChange={(e) => set('sources', p.sources.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
            </Field>
            <button type="button" className="btn link" onClick={() => set('sources', p.sources.filter((_, j) => j !== i))}>
              Odebrat
            </button>
          </div>
        ))}
        <button
          type="button"
          className="btn"
          onClick={() => set('sources', [...p.sources, { title: '', date: new Date().toISOString().slice(0, 10) }])}
        >
          + Přidat zdroj
        </button>
      </section>
    </form>
  )
}
