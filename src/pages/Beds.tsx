import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { db, newId, saveBed } from '../data/db'
import { bedSize, polygonArea, rectShape } from '../data/planner'
import { LIGHT_LABELS, MOISTURE_LABELS, type Light, type Moisture } from '../data/types'

export default function Beds() {
  const beds = useLiveQuery(() => db.beds.toArray(), [])
  const plantings = useLiveQuery(() => db.plantings.toArray(), [])
  const nav = useNavigate()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [w, setW] = useState('4')
  const [h, setH] = useState('2')
  const [light, setLight] = useState<Light>('slunce')
  const [moisture, setMoisture] = useState<Moisture>('cerstva')

  async function create(e: React.FormEvent) {
    e.preventDefault()
    const id = newId()
    await saveBed({
      id,
      updatedAt: Date.now(),
      name: name || 'Nový záhon',
      shape: rectShape(Number(w.replace(',', '.')) || 4, Number(h.replace(',', '.')) || 2),
      light,
      moisture,
    })
    nav(`/zahony/${id}`)
  }

  const list = (beds ?? []).filter((b) => !b.deleted).sort((a, b) => b.updatedAt - a.updatedAt)

  return (
    <div className="page">
      <header className="pagehead">
        <h1>Plánovač</h1>
        {!creating && (
          <button className="btn primary" onClick={() => setCreating(true)}>
            + Nový záhon
          </button>
        )}
      </header>

      {creating && (
        <form className="panel" onSubmit={create}>
          <div className="fields">
            <label className="field wide">
              <span>Název</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Záhon u terasy" autoFocus />
            </label>
            <label className="field">
              <span>Šířka (m)</span>
              <input inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} />
            </label>
            <label className="field">
              <span>Hloubka (m)</span>
              <input inputMode="decimal" value={h} onChange={(e) => setH(e.target.value)} />
            </label>
            <label className="field">
              <span>Světlo</span>
              <select value={light} onChange={(e) => setLight(e.target.value as Light)}>
                {(Object.keys(LIGHT_LABELS) as Light[]).map((l) => (
                  <option key={l} value={l}>{LIGHT_LABELS[l]}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Vlhkost půdy</span>
              <select value={moisture} onChange={(e) => setMoisture(e.target.value as Moisture)}>
                {(Object.keys(MOISTURE_LABELS) as Moisture[]).map((m) => (
                  <option key={m} value={m}>{MOISTURE_LABELS[m]}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="row">
            <button className="btn primary">Vytvořit</button>
            <button type="button" className="btn" onClick={() => setCreating(false)}>Zrušit</button>
          </div>
        </form>
      )}

      {beds && list.length === 0 && !creating && <p className="empty">Zatím žádný záhon. Založ první.</p>}

      <div className="grid">
        {list.map((b) => {
          const s = bedSize(b)
          const n = (plantings ?? []).filter((p) => p.bedId === b.id && !p.deleted).length
          return (
            <Link key={b.id} to={`/zahony/${b.id}`} className="card">
              <div className="cardbody">
                <strong>{b.name}</strong>
                <span className="meta">
                  {s.w} × {s.h} m · {polygonArea(b.shape).toFixed(1)} m²
                </span>
                <span className="meta">
                  {LIGHT_LABELS[b.light]} · {MOISTURE_LABELS[b.moisture]} · {n} skupin
                </span>
              </div>
            </Link>
          )
        })}
      </div>

    </div>
  )
}
