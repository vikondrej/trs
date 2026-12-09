import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PhotoImg from '../components/PhotoImg'
import { db, deleteBed, deletePlanting, newId, saveBed, savePlanting } from '../data/db'
import {
  bedSize,
  checkBed,
  countFor,
  defaultRadius,
  dotsFor,
  fitsBed,
  isSpecimen,
  maxHeight,
  mixCounts,
  mixPoints,
  mixTotal,
  plantWidthM,
  polygonArea,
  rectShape,
  shoppingList,
  shortCode,
  spacingM,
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
  type PlantType,
  type Planting,
  type PlantMix,
} from '../data/types'

type Tab = 'pridat' | 'nakup' | 'kontrola' | 'zahon'

const fillFor = (p: Plant | undefined, month: number | null) => {
  if (!p) return '#ccc'
  const c = p.flowerColors[0]
  const base = c && c !== 'vícebarevná' ? COLOR_SWATCH[c] : p.type === 'strom' || p.type === 'ker' ? '#8fb07a' : '#b9c7a8'
  if (month === null) return base
  return p.bloomMonths.includes(month) ? base : '#d9dccf'
}

const TYPE_CHIPS: { t: PlantType | ''; label: string }[] = [
  { t: '', label: 'Vše' },
  { t: 'trvalka', label: 'Trvalky' },
  { t: 'ker', label: 'Keře' },
  { t: 'strom', label: 'Stromy' },
  { t: 'popinava', label: 'Popínavky' },
]

const m2 = (v: number) => v.toFixed(v < 10 ? 1 : 0).replace('.', ',')
const cm = (m: number) => `${Math.round(m * 100)} cm`
const len = (m: number) => (m >= 1 ? `${m2(m)} m` : cm(m))

/** Pěkná délka měřítka, aby na obrazovce měla 70–160 px. */
function scaleLen(z: number) {
  for (const L of [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100]) if (L * z >= 70) return L
  return 100
}

type View = { cx: number; cy: number; z: number }
type Gesture =
  | { kind: 'pan'; sx: number; sy: number; cx: number; cy: number; moved: boolean }
  | { kind: 'drag'; id: string; dx: number; dy: number; moved: boolean }
  | { kind: 'pinch'; d0: number; z0: number; wx: number; wy: number }
  | null

export default function BedEditor() {
  const { id } = useParams()
  const nav = useNavigate()
  const bed = useLiveQuery(() => db.beds.get(id!), [id])
  const allPlantings = useLiveQuery(() => db.plantings.where('bedId').equals(id!).toArray(), [id])
  const allPlants = useLiveQuery(() => db.plants.toArray(), [])
  const projects = useLiveQuery(() => db.projects.toArray(), [])

  const [selected, setSelected] = useState<string | null>(null)
  const [armed, setArmed] = useState<string | null>(null)
  const [month, setMonth] = useState<number | null>(null)
  const [tab, setTab] = useState<Tab>('pridat')
  const [fitChoice, setOnlyFit] = useState<boolean | null>(null)
  const [typeF, setTypeF] = useState<PlantType | ''>('')
  const [limit, setLimit] = useState(120)
  const [q, setQ] = useState('')
  const [sheetOpen, setSheetOpen] = useState(true)
  const [dragPos, setDragPos] = useState<{ id: string; x: number; y: number } | null>(null)
  const [view, setView] = useState<View | null>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const wrapRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<Gesture>(null)

  const plants = useMemo(() => new Map((allPlants ?? []).filter((p) => !p.deleted).map((p) => [p.id, p])), [allPlants])
  const plantings = useMemo(() => (allPlantings ?? []).filter((p) => !p.deleted), [allPlantings])
  const warnings = useMemo(() => (bed ? checkBed(bed, plantings, plants) : []), [bed, plantings, plants])
  const warnedIds = new Set(warnings.flatMap((w) => w.plantingIds))

  const ready = !!(bed && !bed.deleted && allPlantings && allPlants)
  // velikost plochy pro plán
  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setBox({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [ready])

  const size = bed ? bedSize(bed) : { w: 1, h: 1 }
  const fitView = (): View | null => {
    if (!box.w || !box.h) return null
    const pad = 0.6
    const z = Math.min(box.w / (size.w + pad), box.h / (size.h + pad))
    return { cx: size.w / 2, cy: size.h / 2, z }
  }
  // první zobrazení a změna rozměru záhonu = celý záhon
  const fitKey = `${size.w}x${size.h}`
  const lastFit = useRef('')
  useEffect(() => {
    if (!box.w) return
    if (lastFit.current !== fitKey || !view) {
      lastFit.current = fitKey
      setView(fitView())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box.w, box.h, fitKey])

  if (bed === undefined || !allPlantings || !allPlants) return <div className="page">Načítám…</div>
  if (!bed || bed.deleted) return <div className="page">Záhon nenalezen.</div>

  const { w, h } = size
  const sel = plantings.find((p) => p.id === selected)
  const selPlant = sel && plants.get(sel.plantId)
  const armedPlant = armed ? plants.get(armed) : undefined
  const v = view ?? { cx: w / 2, cy: h / 2, z: 60 }
  const vb = { x: v.cx - box.w / 2 / v.z, y: v.cy - box.h / 2 / v.z, w: box.w / v.z || 1, h: box.h / v.z || 1 }
  const px = 1 / v.z // 1 obrazovkový pixel v metrech
  // karta výběru se ukáže na opačné straně než vybraná skupina, aby ji nezakrývala
  const cardSide = sel && (sel.x - vb.x) * v.z < box.w / 2 ? ' right' : ''

  // ---------- gesta ----------
  function toWorld(clientX: number, clientY: number) {
    const r = svgRef.current!.getBoundingClientRect()
    return { x: vb.x + (clientX - r.left) / v.z, y: vb.y + (clientY - r.top) / v.z }
  }
  function startPinch() {
    const [a, b] = [...pointers.current.values()]
    const mid = toWorld((a.x + b.x) / 2, (a.y + b.y) / 2)
    gesture.current = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: v.z, wx: mid.x, wy: mid.y }
    setDragPos(null)
  }
  function onDown(e: React.PointerEvent) {
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) return startPinch()
    if (pointers.current.size > 2) return
    const target = (e.target as Element).closest('[data-pl]')
    const plId = target?.getAttribute('data-pl')
    const pl = plId ? plantings.find((p) => p.id === plId) : undefined
    if (pl && !armed) {
      const p = toWorld(e.clientX, e.clientY)
      setSelected(pl.id)
      gesture.current = { kind: 'drag', id: pl.id, dx: p.x - pl.x, dy: p.y - pl.y, moved: false }
    } else {
      gesture.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, cx: v.cx, cy: v.cy, moved: false }
    }
  }
  function onMove(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gesture.current
    if (!g) return
    if (g.kind === 'pinch' && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()]
      const z = Math.min(800, Math.max(4, (g.z0 * Math.hypot(a.x - b.x, a.y - b.y)) / g.d0))
      const r = svgRef.current!.getBoundingClientRect()
      const mx = (a.x + b.x) / 2 - r.left
      const my = (a.y + b.y) / 2 - r.top
      // bod pod prsty zůstává pod prsty
      setView({ z, cx: g.wx - mx / z + box.w / 2 / z, cy: g.wy - my / z + box.h / 2 / z })
    } else if (g.kind === 'pan') {
      const dx = e.clientX - g.sx
      const dy = e.clientY - g.sy
      if (!g.moved && Math.hypot(dx, dy) < 6) return
      g.moved = true
      setView({ z: v.z, cx: g.cx - dx / v.z, cy: g.cy - dy / v.z })
    } else if (g.kind === 'drag') {
      const p = toWorld(e.clientX, e.clientY)
      const snap = (n: number) => Math.round(n * 20) / 20 // 5 cm
      const nx = snap(Math.min(w, Math.max(0, p.x - g.dx)))
      const ny = snap(Math.min(h, Math.max(0, p.y - g.dy)))
      const pl = plantings.find((x) => x.id === g.id)
      if (!g.moved && pl && Math.hypot(nx - pl.x, ny - pl.y) < 3 * px) return
      g.moved = true
      setDragPos({ id: g.id, x: nx, y: ny })
    }
  }
  async function onUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId)
    const g = gesture.current
    if (pointers.current.size > 0) {
      // z dvou prstů zůstal jeden: pokračuj posouváním
      const [a] = [...pointers.current.values()]
      gesture.current = { kind: 'pan', sx: a.x, sy: a.y, cx: v.cx, cy: v.cy, moved: true }
      return
    }
    gesture.current = null
    if (g?.kind === 'drag' && dragPos) {
      const pl = plantings.find((p) => p.id === dragPos.id)
      if (pl) await savePlanting({ ...pl, x: dragPos.x, y: dragPos.y })
      setDragPos(null)
    } else if (g?.kind === 'pan' && !g.moved) {
      if (armedPlant) {
        const p = toWorld(e.clientX, e.clientY)
        if (p.x >= 0 && p.y >= 0 && p.x <= w && p.y <= h) await addPlant(armedPlant, p.x, p.y)
      } else setSelected(null)
    }
  }
  function onWheel(e: React.WheelEvent) {
    const r = svgRef.current!.getBoundingClientRect()
    const mx = e.clientX - r.left
    const my = e.clientY - r.top
    const wpt = toWorld(e.clientX, e.clientY)
    const z = Math.min(800, Math.max(4, v.z * Math.exp(-e.deltaY / 400)))
    setView({ z, cx: wpt.x - mx / z + box.w / 2 / z, cy: wpt.y - my / z + box.h / 2 / z })
  }
  const zoomBy = (f: number) => setView({ ...v, z: Math.min(800, Math.max(4, v.z * f)) })

  async function addPlant(p: Plant, x?: number, y?: number) {
    const r = defaultRadius(p)
    const pl: Planting = {
      id: newId(),
      updatedAt: Date.now(),
      bedId: bed!.id,
      plantId: p.id,
      x: Math.round(Math.min(w, Math.max(0, x ?? v.cx)) * 20) / 20,
      y: Math.round(Math.min(h, Math.max(0, y ?? v.cy)) * 20) / 20,
      radius: r,
      count: countFor(p, r),
    }
    await savePlanting(pl)
    setSelected(pl.id)
    setArmed(null)
  }
  async function addMix() {
    const s = Math.min(1, w, h)
    const pl: Planting = {
      id: newId(),
      updatedAt: Date.now(),
      bedId: bed!.id,
      plantId: '',
      x: Math.round(Math.min(w - s / 2, Math.max(s / 2, v.cx)) * 20) / 20,
      y: Math.round(Math.min(h - s / 2, Math.max(s / 2, v.cy)) * 20) / 20,
      radius: s / 2,
      count: 7,
      mix: { w: s, h: s, density: 7, seed: Math.floor(Math.random() * 1e9), members: [] },
    }
    await savePlanting(pl)
    setSelected(pl.id)
    setArmed(null)
  }
  const saveMix = (pl: Planting, patch: Partial<PlantMix>) => {
    const mix = { ...pl.mix!, ...patch }
    return savePlanting({
      ...pl,
      mix,
      count: mixTotal(mix),
      radius: Math.hypot(mix.w, mix.h) / 2,
      plantId: mix.members[0]?.plantId ?? '',
    })
  }
  async function addToMix(p: Plant) {
    if (!sel?.mix || sel.mix.members.some((m) => m.plantId === p.id)) return
    await saveMix(sel, { members: [...sel.mix.members, { plantId: p.id, share: 3 }] })
  }
  function arm(p: Plant) {
    if (sel?.mix) return addToMix(p)
    setArmed(p.id)
    setSelected(null)
    setSheetOpen(false)
  }

  // ---------- seznam k přidání ----------
  const onlyFit = fitChoice ?? !bed.projectId
  const liveProjects = (projects ?? []).filter((p) => !p.deleted)
  const project = bed.projectId ? liveProjects.find((p) => p.id === bed.projectId) : undefined
  const inProject = project && new Set(project.plantIds)
  const needle = q.trim().toLowerCase()
  const candidates = [...plants.values()]
    .filter((p) => !inProject || inProject.has(p.id))
    .filter((p) => !typeF || p.type === typeF)
    .filter((p) => !onlyFit || fitsBed(p, bed).ok)
    .filter((p) => !needle || [plantName(p), p.czechName].filter(Boolean).some((s) => s!.toLowerCase().includes(needle)))
    .sort((a, b) => plantName(a).localeCompare(plantName(b), 'cs'))

  const shop = shoppingList(plantings, plants)
  const shopText = shop.map((s) => `${s.count}× ${plantName(s.plant)}${s.plant.czechName ? ` (${s.plant.czechName})` : ''}`).join('\n')

  // ---------- mřížka ----------
  const grid = []
  const minor = v.z > 90 ? 0.1 : v.z > 25 ? 0.5 : null
  for (const step of minor ? [minor, 1] : [1]) {
    const cls = step === 1 ? 'g1' : 'g0'
    for (let x = 0; x <= w + 1e-6; x += step)
      if (step === 1 || Math.abs(x - Math.round(x)) > 1e-6) grid.push(<line key={`${cls}x${x}`} x1={x} y1={0} x2={x} y2={h} className={cls} strokeWidth={px} />)
    for (let y = 0; y <= h + 1e-6; y += step)
      if (step === 1 || Math.abs(y - Math.round(y)) > 1e-6) grid.push(<line key={`${cls}y${y}`} x1={0} y1={y} x2={w} y2={y} className={cls} strokeWidth={px} />)
  }
  const L = scaleLen(v.z)

  return (
    <div className={`page planner ${sheetOpen ? 'sheet-open' : 'sheet-closed'}`}>
      <header className="plhead">
        <button className="plback" onClick={() => nav('/zahony')} aria-label="Zpět na záhony">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <div className="pltitle">
          <h1>{bed.name}</h1>
          <p className="sub">
            {m2(w)} × {m2(h)} m · {m2(polygonArea(bed.shape))} m² · {LIGHT_LABELS[bed.light]} · {MOISTURE_LABELS[bed.moisture]}
          </p>
        </div>
        <div className="months">
          <button className={month === null ? 'chip on' : 'chip'} onClick={() => setMonth(null)}>Vše</button>
          {[3, 4, 5, 6, 7, 8, 9, 10, 11].map((m) => (
            <button key={m} className={month === m ? 'chip on' : 'chip'} onClick={() => setMonth(month === m ? null : m)}>{MONTHS[m - 1]}</button>
          ))}
        </div>
      </header>

      <div className="plannerbody">
        <div className="plan" ref={wrapRef}>
          {box.w > 0 && (
            <svg
              ref={svgRef}
              width={box.w}
              height={box.h}
              viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onWheel={onWheel}
              className={armed ? 'armed' : ''}
            >
              <polygon points={bed.shape.map((p) => `${p.x},${p.y}`).join(' ')} className="bedshape" strokeWidth={2 * px} />
              {grid}
              {plantings.map((pl) => {
                if (pl.mix) {
                  const pos = dragPos?.id === pl.id ? dragPos : pl
                  const mx = pl.mix
                  const isSel = pl.id === selected
                  const sp = 1 / Math.sqrt(mx.density)
                  const lbl = 12 * px
                  return (
                    <g key={pl.id} data-pl={pl.id} className={`grp mix${isSel ? ' sel' : ''}${warnedIds.has(pl.id) ? ' warn' : ''}`}>
                      <rect x={pos.x - mx.w / 2} y={pos.y - mx.h / 2} width={mx.w} height={mx.h} rx={Math.min(mx.w, mx.h) * 0.08} className="area" strokeWidth={(isSel ? 3 : 1.5) * px} strokeDasharray={`${7 * px} ${4 * px}`} />
                      {mixPoints(mx).map((d, i) => {
                        const p = plants.get(d.plantId)
                        const r = Math.min((p ? plantWidthM(p) : sp) / 2, sp * 0.45)
                        return (
                          <g key={i}>
                            <circle cx={pos.x + d.x} cy={pos.y + d.y} r={r} fill={fillFor(p, month)} className="dot" strokeWidth={px} />
                            {r * v.z > 11 && p && (
                              <text x={pos.x + d.x} y={pos.y + d.y} fontSize={Math.min(r * 0.75, 11 * px)} className="cnt">{shortCode(p)}</text>
                            )}
                          </g>
                        )
                      })}
                      {mx.w * v.z > 60 && (
                        <text x={pos.x} y={pos.y - mx.h / 2 - lbl * 0.9} fontSize={lbl}>
                          Směs · {mx.members.length} druhů · {pl.count} ks
                        </text>
                      )}
                    </g>
                  )
                }
                const p = plants.get(pl.plantId)
                const pos = dragPos?.id === pl.id ? dragPos : pl
                const isSel = pl.id === selected
                const fill = fillFor(p, month)
                const pw = p ? plantWidthM(p) : 0.4
                const dotR = Math.min(pw / 2, (p ? spacingM(p) : 0.4) / 2, pl.radius)
                const showDots = pl.count > 1 && pl.count <= 150 && dotR * v.z > 2.5
                const labelSize = 12 * px
                const showLabel = pl.radius * v.z > 16
                return (
                  <g key={pl.id} data-pl={pl.id} className={`grp${isSel ? ' sel' : ''}${warnedIds.has(pl.id) ? ' warn' : ''}`}>
                    <circle cx={pos.x} cy={pos.y} r={pl.radius} fill={fill} className="area" strokeWidth={(isSel ? 3 : 1.2) * px} strokeDasharray={warnedIds.has(pl.id) ? `${6 * px} ${4 * px}` : undefined} />
                    {showDots &&
                      dotsFor(pl.count, Math.max(0, pl.radius - dotR * 0.9)).map((d, i) => (
                        <circle key={i} cx={pos.x + d.x} cy={pos.y + d.y} r={dotR * 0.82} fill={fill} className="dot" strokeWidth={px} />
                      ))}
                    {pl.count === 1 && <circle cx={pos.x} cy={pos.y} r={Math.max(2.5 * px, Math.min(0.06, pl.radius * 0.08))} className="trunk" />}
                    {showLabel && (
                      <g className="lbl">
                        <text x={pos.x} y={pos.y - labelSize * 0.15} fontSize={labelSize}>{p ? shortCode(p) : '?'}</text>
                        <text x={pos.x} y={pos.y + labelSize * 1.05} fontSize={labelSize * 0.85} className="cnt">{pl.count} ks</text>
                      </g>
                    )}
                  </g>
                )
              })}
              <text x={w / 2} y={h + 22 * px} className="front" fontSize={11 * px}>▼ pohled zepředu</text>
            </svg>
          )}

          <div className="plzoom">
            <button onClick={() => zoomBy(1.4)} aria-label="Přiblížit">+</button>
            <button onClick={() => zoomBy(1 / 1.4)} aria-label="Oddálit">−</button>
            <button onClick={() => setView(fitView())} aria-label="Celý záhon" className="fit">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </button>
          </div>
          <div className="plscale"><span style={{ width: L * v.z }} />{len(L)}</div>

          {armedPlant && (
            <div className="plhint">
              Ťukni do záhonu, kam dát <b>{plantName(armedPlant)}</b>
              <button onClick={() => setArmed(null)}>Zrušit</button>
            </div>
          )}

          {sel?.mix && !armed && <MixCard side={cardSide} pl={sel} plants={plants} bedW={w} bedH={h} month={month} onSave={saveMix} onClose={() => setSelected(null)} onDelete={async () => { await deletePlanting(sel.id); setSelected(null) }} />}

          {sel && selPlant && !sel.mix && !armed && (
            <div className={`selcard${cardSide}`}>
              <div className="selhead">
                <span className="mini">{selPlant.photos[0] ? <PhotoImg photo={selPlant.photos[0]} /> : '🌱'}</span>
                <div>
                  <strong className="sci">{plantName(selPlant)}</strong>
                  <div className="meta">
                    {[selPlant.czechName, maxHeight(selPlant) ? `výška ${len(maxHeight(selPlant) / 100)}` : '', `šířka ${len(plantWidthM(selPlant))}`, selPlant.perM2 ? `${selPlant.perM2} ks/m²` : isSpecimen(selPlant) ? 'solitéra' : `spon ${cm(spacingM(selPlant))}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>
                <button className="selx" onClick={() => setSelected(null)} aria-label="Zavřít">×</button>
              </div>
              <label className="field">
                <span>Průměr {isSpecimen(selPlant) && sel.count === 1 ? 'koruny' : 'skupiny'}: {len(sel.radius * 2)} · plocha {m2(Math.PI * sel.radius ** 2)} m²</span>
                <input
                  type="range"
                  min={Math.max(0.05, Math.min(plantWidthM(selPlant), spacingM(selPlant)) / 2)}
                  max={Math.max(1, Math.max(w, h) / 2, plantWidthM(selPlant))}
                  step={0.05}
                  value={sel.radius}
                  onChange={(e) => {
                    const r = Number(e.target.value)
                    savePlanting({ ...sel, radius: r, count: countFor(selPlant, r) })
                  }}
                />
              </label>
              <div className="row">
                <div className="counter">
                  <button className="btn" onClick={() => savePlanting({ ...sel, count: Math.max(1, sel.count - 1) })}>−</button>
                  <span>{sel.count} ks</span>
                  <button className="btn" onClick={() => savePlanting({ ...sel, count: sel.count + 1 })}>+</button>
                </div>
                <Link className="btn" to={`/rostlina/${selPlant.id}`}>Detail</Link>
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
        </div>

        <aside className="side">
          <button className="sheethandle" onClick={() => setSheetOpen((o) => !o)} aria-label={sheetOpen ? 'Sbalit panel' : 'Rozbalit panel'}>
            <span />
          </button>
          <div className="tabs">
            {([
              ['pridat', 'Přidat'],
              ['nakup', `Nákup${shop.length ? ` (${shop.reduce((a, s) => a + s.count, 0)})` : ''}`],
              ['kontrola', `Kontrola${warnings.length ? ` (${warnings.length})` : ''}`],
              ['zahon', 'Záhon'],
            ] as [Tab, string][]).map(([t, label]) => (
              <button key={t} className={tab === t ? 'on' : ''} onClick={() => { setTab(t); setSheetOpen(true) }}>{label}</button>
            ))}
          </div>

          <div className="sidebody">
          {tab === 'pridat' && (
            <div className="panel addpanel">
              {liveProjects.length > 0 && (
                <select value={project?.id ?? ''} onChange={(e) => saveBed({ ...bed, projectId: e.target.value || undefined })}>
                  <option value="">Sortiment: celá knihovna</option>
                  {liveProjects.map((p) => (
                    <option key={p.id} value={p.id}>Sortiment: projekt {p.name}</option>
                  ))}
                </select>
              )}
              <input type="search" placeholder="Hledat rostlinu…" value={q} onChange={(e) => { setQ(e.target.value); setLimit(120) }} />
              <div className="typechips">
                {TYPE_CHIPS.map((c) => (
                  <button key={c.t} className={typeF === c.t ? 'chip on' : 'chip'} onClick={() => { setTypeF(c.t); setLimit(120) }}>{c.label}</button>
                ))}
              </div>
              <label className="checks">
                <input type="checkbox" checked={onlyFit} onChange={(e) => setOnlyFit(e.target.checked)} /> jen vhodné pro stanoviště ({LIGHT_LABELS[bed.light].toLowerCase()}, {MOISTURE_LABELS[bed.moisture].toLowerCase()})
              </label>
              {sel?.mix ? (
                <p className="hint mixhint">Vybraná je směs: ťuknutím na rostlinu ji přidáš do směsi.</p>
              ) : (
                <p className="hint">Ťukni na rostlinu a pak do záhonu, kam ji chceš dát. Tlačítko + ji dá doprostřed pohledu.</p>
              )}
              <button className="btn mixbtn" onClick={addMix}>+ Nová směs (divoká výsadba)</button>
              {candidates.length === 0 && <p className="hint">Žádná rostlina. Zkus vypnout filtr nebo změnit typ.</p>}
              <ul className="picklist">
                {candidates.slice(0, limit).map((p) => (
                  <li key={p.id} className={armed === p.id ? 'on' : ''}>
                    <button className="pickmain" onClick={() => arm(p)}>
                      <span className="mini">{p.photos[0] ? <PhotoImg photo={p.photos[0]} /> : '🌱'}</span>
                      <span>
                        <em>{plantName(p)}</em>
                        <small>
                          {[p.czechName, maxHeight(p) ? `v. ${len(maxHeight(p) / 100)}` : '', `š. ${len(plantWidthM(p))}`].filter(Boolean).join(' · ')}
                          {p.bloomMonths.length ? ` · ${MONTHS[Math.min(...p.bloomMonths) - 1]}–${MONTHS[Math.max(...p.bloomMonths) - 1]}` : ''}
                        </small>
                      </span>
                    </button>
                    <button className="plus" onClick={() => (sel?.mix ? addToMix(p) : addPlant(p))} aria-label={sel?.mix ? 'Přidat do směsi' : 'Přidat doprostřed'}>+</button>
                  </li>
                ))}
              </ul>
              {candidates.length > limit && (
                <button className="btn more" onClick={() => setLimit((l) => l + 200)}>Zobrazit další ({candidates.length - limit})</button>
              )}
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
          </div>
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

function MixCard({
  side,
  pl,
  plants,
  bedW,
  bedH,
  month,
  onSave,
  onClose,
  onDelete,
}: {
  side: string
  pl: Planting
  plants: Map<string, Plant>
  bedW: number
  bedH: number
  month: number | null
  onSave: (pl: Planting, patch: Partial<PlantMix>) => Promise<unknown>
  onClose: () => void
  onDelete: () => void
}) {
  const mx = pl.mix!
  const counts = mixCounts(mx)
  const sum = mx.members.reduce((a, m) => a + m.share, 0) || 1
  const setShare = (id: string, share: number) =>
    onSave(pl, { members: mx.members.map((m) => (m.plantId === id ? { ...m, share: Math.max(1, Math.min(10, share)) } : m)) })
  const area = mx.w * mx.h
  const dim = (k: 'w' | 'h', max: number) => (
    <label className="field">
      <span>{k === 'w' ? 'Šířka' : 'Hloubka'}: {m2(mx[k])} m</span>
      <input type="range" min={0.3} max={Math.max(1, max)} step={0.1} value={mx[k]} onChange={(e) => onSave(pl, { [k]: Number(e.target.value) })} />
    </label>
  )
  return (
    <div className={`selcard mixcard${side}`}>
      <div className="selhead">
        <div>
          <strong>Směs – divoká výsadba</strong>
          <div className="meta">
            {m2(area)} m² · {pl.count} ks celkem · {mx.members.length ? `${mx.members.length} druhů` : 'zatím bez druhů'}
          </div>
        </div>
        <button className="selx" onClick={onClose} aria-label="Zavřít">×</button>
      </div>
      <div className="mixdims">
        {dim('w', bedW)}
        {dim('h', bedH)}
      </div>
      <div className="row">
        <span className="meta">Hustota</span>
        <div className="counter">
          <button className="btn" onClick={() => onSave(pl, { density: Math.max(1, mx.density - 1) })}>−</button>
          <span>{mx.density} ks/m²</span>
          <button className="btn" onClick={() => onSave(pl, { density: mx.density + 1 })}>+</button>
        </div>
        <button className="btn" onClick={() => onSave(pl, { seed: Math.floor(Math.random() * 1e9) })}>Zamíchat</button>
      </div>
      {mx.members.length === 0 && <p className="hint">Přidej druhy ťuknutím na rostliny v seznamu.</p>}
      <ul className="mixlist">
        {mx.members.map((m) => {
          const p = plants.get(m.plantId)
          return (
            <li key={m.plantId}>
              <span className="sw" style={{ background: fillFor(p, month) }} />
              <span className="nm">
                <em>{p ? plantName(p) : '?'}</em>
                <small>{counts.get(m.plantId) ?? 0} ks · {Math.round((m.share / sum) * 100)} %</small>
              </span>
              <button className="btn sm" onClick={() => setShare(m.plantId, m.share - 1)} aria-label="Méně">−</button>
              <button className="btn sm" onClick={() => setShare(m.plantId, m.share + 1)} aria-label="Více">+</button>
              <button className="btn sm danger-inline" onClick={() => onSave(pl, { members: mx.members.filter((x) => x.plantId !== m.plantId) })} aria-label="Odebrat ze směsi">×</button>
            </li>
          )
        })}
      </ul>
      <div className="row">
        <button className="btn danger-inline" onClick={onDelete}>Odebrat směs</button>
      </div>
    </div>
  )
}
