import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PhotoImg from '../components/PhotoImg'
import { db, deleteBed, deletePlanting, newId, saveBed, savePlanting } from '../data/db'
import {
  bedSize,
  checkBed,
  countFor,
  defaultRadius,
  fitsBed,
  maxHeight,
  polygonArea,
  rectShape,
  shoppingList,
  shortCode,
} from '../data/planner'
import {
  COLOR_SWATCH,
  LIGHT_LABELS,
  BED_LIGHTS,
  MOISTURE_LABELS,
  MONTHS,
  plantName,
  type Bed,
  type Light,
  type Moisture,
  type Plant,
  type Planting,
} from '../data/types'

type Tab = 'pridat' | 'nakup' | 'kontrola' | 'zahon'

const fillFor = (p: Plant | undefined, month: number | null) => {
  if (!p) return '#ccc'
  const c = p.flowerColors[0]
  const base = c && c !== 'vícebarevná' ? COLOR_SWATCH[c] : '#b9c7a8'
  if (month === null) return base
  return p.bloomMonths.includes(month) ? base : '#d9dccf'
}

export default function BedEditor() {
  const { id } = useParams()
  const nav = useNavigate()
  const bed = useLiveQuery(() => db.beds.get(id!), [id])
  const allPlantings = useLiveQuery(() => db.plantings.where('bedId').equals(id!).toArray(), [id])
  const allPlants = useLiveQuery(() => db.plants.toArray(), [])
  const projects = useLiveQuery(() => db.projects.toArray(), [])

  const [selected, setSelected] = useState<string | null>(null)
  const [month, setMonth] = useState<number | null>(null)
  const [tab, setTab] = useState<Tab>('pridat')
  const [fitChoice, setOnlyFit] = useState<boolean | null>(null)
  const [q, setQ] = useState('')
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; dx: number; dy: number } | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  const plants = useMemo(() => new Map((allPlants ?? []).filter((p) => !p.deleted).map((p) => [p.id, p])), [allPlants])
  const plantings = useMemo(() => (allPlantings ?? []).filter((p) => !p.deleted), [allPlantings])
  const warnings = useMemo(() => (bed ? checkBed(bed, plantings, plants) : []), [bed, plantings, plants])
  const warnedIds = new Set(warnings.flatMap((w) => w.plantingIds))

  if (bed === undefined || !allPlantings || !allPlants) return <div className="page">Načítám…</div>
  if (!bed || bed.deleted) return <div className="page">Záhon nenalezen.</div>

  const { w, h } = bedSize(bed)
  const pad = 0.15
  const sel = plantings.find((p) => p.id === selected)
  const selPlant = sel && plants.get(sel.plantId)

  // ---------- přetahování ----------
  function toBed(e: React.PointerEvent): { x: number; y: number } {
    const svg = svgRef.current!
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse())
    return { x: p.x, y: p.y }
  }
  function onDown(e: React.PointerEvent, pl: Planting) {
    e.stopPropagation()
    ;(e.target as Element).setPointerCapture(e.pointerId)
    const p = toBed(e)
    setSelected(pl.id)
    setDrag({ id: pl.id, x: pl.x, y: pl.y, dx: p.x - pl.x, dy: p.y - pl.y })
  }
  function onMove(e: React.PointerEvent) {
    if (!drag) return
    const p = toBed(e)
    const snap = (v: number) => Math.round(v * 20) / 20 // 5 cm
    const r = Math.min(plantings.find((x) => x.id === drag.id)?.radius ?? 0, w / 2, h / 2)
    setDrag({
      ...drag,
      x: snap(Math.min(w - r, Math.max(r, p.x - drag.dx))),
      y: snap(Math.min(h - r, Math.max(r, p.y - drag.dy))),
    })
  }
  async function onUp() {
    if (!drag) return
    const pl = plantings.find((p) => p.id === drag.id)
    if (pl && (pl.x !== drag.x || pl.y !== drag.y)) await savePlanting({ ...pl, x: drag.x, y: drag.y })
    setDrag(null)
  }

  async function addPlant(p: Plant) {
    const r = defaultRadius(p)
    const n = plantings.length
    const pl: Planting = {
      id: newId(),
      updatedAt: Date.now(),
      bedId: bed!.id,
      plantId: p.id,
      // nové skupiny se řadí do mřížky, aby se nepřekrývaly
      x: Math.min(w - r, r + ((n * 2 * r) % Math.max(w - 2 * r, 0.01))),
      y: Math.min(h - r, r + Math.floor((n * 2 * r) / Math.max(w - 2 * r, 0.01)) * 2 * r),
      radius: r,
      count: countFor(p, r),
    }
    await savePlanting(pl)
    setSelected(pl.id)
  }

  // u záhonu z projektu se nejdřív ukáže celý sortiment projektu
  const onlyFit = fitChoice ?? !bed.projectId
  const liveProjects = (projects ?? []).filter((p) => !p.deleted)
  const project = bed.projectId ? liveProjects.find((p) => p.id === bed.projectId) : undefined
  const inProject = project && new Set(project.plantIds)
  const candidates = [...plants.values()]
    .filter((p) => !inProject || inProject.has(p.id))
    .filter((p) => !onlyFit || fitsBed(p, bed).ok)
    .filter((p) => {
      const n = q.trim().toLowerCase()
      return !n || [plantName(p), p.czechName].filter(Boolean).some((s) => s!.toLowerCase().includes(n))
    })
    .sort((a, b) => plantName(a).localeCompare(plantName(b), 'cs'))

  const shop = shoppingList(plantings, plants)
  const shopText = shop.map((s) => `${s.count}× ${plantName(s.plant)}${s.plant.czechName ? ` (${s.plant.czechName})` : ''}`).join('\n')

  // ---------- vykreslení ----------
  const gridLines = []
  for (let x = 0; x <= w + 1e-6; x += 0.1) {
    const major = Math.abs(x - Math.round(x)) < 1e-6
    gridLines.push(<line key={`x${x}`} x1={x} y1={0} x2={x} y2={h} className={major ? 'g1' : 'g0'} />)
  }
  for (let y = 0; y <= h + 1e-6; y += 0.1) {
    const major = Math.abs(y - Math.round(y)) < 1e-6
    gridLines.push(<line key={`y${y}`} x1={0} y1={y} x2={w} y2={y} className={major ? 'g1' : 'g0'} />)
  }

  return (
    <div className="page planner">
      <header className="pagehead">
        <div>
          <h1>{bed.name}</h1>
          <p className="sub">
            {w} × {h} m · {polygonArea(bed.shape).toFixed(1)} m² · {LIGHT_LABELS[bed.light]} · {MOISTURE_LABELS[bed.moisture]}
          </p>
        </div>
      </header>

      <div className="months">
        <button className={month === null ? 'chip on' : 'chip'} onClick={() => setMonth(null)}>Vše</button>
        {[3, 4, 5, 6, 7, 8, 9, 10, 11].map((m) => (
          <button key={m} className={month === m ? 'chip on' : 'chip'} onClick={() => setMonth(m)}>{MONTHS[m - 1]}</button>
        ))}
      </div>

      <div className="plannerbody">
        <div className="plan">
          <svg
            ref={svgRef}
            viewBox={`${-pad} ${-pad} ${w + 2 * pad} ${h + 2 * pad + 0.2}`}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerDown={() => setSelected(null)}
          >
            <polygon points={bed.shape.map((p) => `${p.x},${p.y}`).join(' ')} className="bedshape" />
            {gridLines}
            {plantings.map((pl) => {
              const p = plants.get(pl.plantId)
              const pos = drag?.id === pl.id ? drag : pl
              const isSel = pl.id === selected
              return (
                <g key={pl.id} onPointerDown={(e) => onDown(e, pl)} className="grp">
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={pl.radius}
                    fill={fillFor(p, month)}
                    className={`${isSel ? 'sel' : ''} ${warnedIds.has(pl.id) ? 'warn' : ''}`}
                  />
                  <text x={pos.x} y={pos.y - 0.01} className="code" fontSize={Math.min(0.16, pl.radius * 0.45)}>
                    {p ? shortCode(p) : '?'}
                  </text>
                  <text x={pos.x} y={pos.y + Math.min(0.15, pl.radius * 0.42)} className="cnt" fontSize={Math.min(0.12, pl.radius * 0.35)}>
                    {pl.count} ks
                  </text>
                </g>
              )
            })}
            <text x={w / 2} y={h + pad + 0.12} className="front" fontSize={0.1}>▼ pohled zepředu</text>
          </svg>
        </div>

        <aside className="side">
          {sel && selPlant && (
            <div className="panel selpanel">
              <strong className="sci">{plantName(selPlant)}</strong>
              {selPlant.czechName && <div className="cz">{selPlant.czechName}</div>}
              <div className="meta">
                výška {maxHeight(selPlant) || '?'} cm · {selPlant.perM2 ? `${selPlant.perM2} ks/m²` : selPlant.widthCm ? `šířka ${selPlant.widthCm} cm` : 'spon nezadán'}
              </div>
              <label className="field">
                <span>Průměr skupiny: {(sel.radius * 200).toFixed(0)} cm</span>
                <input
                  type="range"
                  min={0.1}
                  max={Math.max(1, Math.min(w, h) / 2)}
                  step={0.05}
                  value={sel.radius}
                  onChange={(e) => {
                    const r = Number(e.target.value)
                    savePlanting({ ...sel, radius: r, count: countFor(selPlant, r) })
                  }}
                />
              </label>
              <div className="row counter">
                <button className="btn" onClick={() => savePlanting({ ...sel, count: Math.max(1, sel.count - 1) })}>−</button>
                <span>{sel.count} ks</span>
                <button className="btn" onClick={() => savePlanting({ ...sel, count: sel.count + 1 })}>+</button>
              </div>
              <div className="row">
                <Link className="btn" to={`/rostlina/${selPlant.id}`}>Detail rostliny</Link>
                <button
                  className="btn danger-inline"
                  onClick={async () => {
                    await deletePlanting(sel.id)
                    setSelected(null)
                  }}
                >
                  Odebrat
                </button>
              </div>
            </div>
          )}

          <div className="tabs">
            <button className={tab === 'pridat' ? 'on' : ''} onClick={() => setTab('pridat')}>Přidat</button>
            <button className={tab === 'nakup' ? 'on' : ''} onClick={() => setTab('nakup')}>Nákup</button>
            <button className={tab === 'kontrola' ? 'on' : ''} onClick={() => setTab('kontrola')}>
              Kontrola{warnings.length ? ` (${warnings.length})` : ''}
            </button>
            <button className={tab === 'zahon' ? 'on' : ''} onClick={() => setTab('zahon')}>Záhon</button>
          </div>

          {tab === 'pridat' && (
            <div className="panel">
              {liveProjects.length > 0 && (
                <select value={project?.id ?? ''} onChange={(e) => saveBed({ ...bed, projectId: e.target.value || undefined })}>
                  <option value="">Sortiment: celá knihovna</option>
                  {liveProjects.map((p) => (
                    <option key={p.id} value={p.id}>Sortiment: projekt {p.name}</option>
                  ))}
                </select>
              )}
              <input type="search" placeholder="Hledat rostlinu…" value={q} onChange={(e) => setQ(e.target.value)} />
              <label className="checks">
                <input type="checkbox" checked={onlyFit} onChange={(e) => setOnlyFit(e.target.checked)} /> jen vhodné pro stanoviště
              </label>
              {candidates.length === 0 && <p className="hint">Žádná rostlina. Přidej rostliny do knihovny nebo vypni filtr.</p>}
              <ul className="picklist">
                {candidates.map((p) => (
                  <li key={p.id}>
                    <button onClick={() => addPlant(p)}>
                      <span className="mini">{p.photos[0] ? <PhotoImg photo={p.photos[0]} /> : '🌱'}</span>
                      <span>
                        <em>{plantName(p)}</em>
                        <small>
                          {p.czechName} {maxHeight(p) ? `· ${maxHeight(p)} cm` : ''}
                          {p.bloomMonths.length ? ` · ${MONTHS[Math.min(...p.bloomMonths) - 1]}–${MONTHS[Math.max(...p.bloomMonths) - 1]}` : ''}
                        </small>
                      </span>
                      <span className="plus">+</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === 'nakup' && (
            <div className="panel">
              {shop.length === 0 ? (
                <p className="hint">Záhon je zatím prázdný.</p>
              ) : (
                <>
                  <table className="shop">
                    <tbody>
                      {shop.map((s) => (
                        <tr key={s.plant.id}>
                          <td className="n">{s.count}×</td>
                          <td>
                            <em>{plantName(s.plant)}</em>
                            {s.plant.czechName && <small> {s.plant.czechName}</small>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td className="n">{shop.reduce((a, s) => a + s.count, 0)}</td>
                        <td>kusů celkem</td>
                      </tr>
                    </tfoot>
                  </table>
                  <button
                    className="btn"
                    onClick={async () => {
                      const text = `${bed.name}\n\n${shopText}`
                      if (navigator.share) await navigator.share({ title: bed.name, text }).catch(() => {})
                      else await navigator.clipboard.writeText(text)
                    }}
                  >
                    Sdílet / kopírovat seznam
                  </button>
                </>
              )}
            </div>
          )}

          {tab === 'kontrola' && (
            <div className="panel">
              {warnings.length === 0 ? (
                <p className="hint">Žádné problémy. Kontroluje se stanoviště a jestli vysoká rostlina nestojí před nízkou.</p>
              ) : (
                <ul className="warnlist">
                  {warnings.map((wn, i) => (
                    <li key={i}>
                      <button onClick={() => setSelected(wn.plantingIds[0])}>⚠ {wn.text}</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === 'zahon' && <BedSettings bed={bed} onDelete={async () => { await deleteBed(bed.id); nav('/zahony') }} />}
        </aside>
      </div>
    </div>
  )
}

function BedSettings({ bed, onDelete }: { bed: Bed; onDelete: () => void }) {
  const s = bedSize(bed)
  const [name, setName] = useState(bed.name)
  const [w, setW] = useState(String(s.w))
  const [h, setH] = useState(String(s.h))
  const [light, setLight] = useState<Light>(bed.light)
  const [moisture, setMoisture] = useState<Moisture>(bed.moisture)
  const [notes, setNotes] = useState(bed.notes ?? '')
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault()
        saveBed({
          ...bed,
          name,
          light,
          moisture,
          notes,
          shape: rectShape(Number(w.replace(',', '.')) || s.w, Number(h.replace(',', '.')) || s.h),
        })
      }}
    >
      <div className="fields">
        <label className="field wide"><span>Název</span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="field"><span>Šířka (m)</span><input inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} /></label>
        <label className="field"><span>Hloubka (m)</span><input inputMode="decimal" value={h} onChange={(e) => setH(e.target.value)} /></label>
        <label className="field">
          <span>Světlo</span>
          <select value={light} onChange={(e) => setLight(e.target.value as Light)}>
            {BED_LIGHTS.map((l) => <option key={l} value={l}>{LIGHT_LABELS[l]}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Vlhkost půdy</span>
          <select value={moisture} onChange={(e) => setMoisture(e.target.value as Moisture)}>
            {(Object.keys(MOISTURE_LABELS) as Moisture[]).map((m) => <option key={m} value={m}>{MOISTURE_LABELS[m]}</option>)}
          </select>
        </label>
        <label className="field wide"><span>Poznámky</span><textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      </div>
      <div className="row">
        <button className="btn primary">Uložit</button>
        <button type="button" className="btn danger-inline" onClick={() => confirm('Smazat celý záhon?') && onDelete()}>
          Smazat záhon
        </button>
      </div>
    </form>
  )
}
