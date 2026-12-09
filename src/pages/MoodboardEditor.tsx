import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PhotoImg from '../components/PhotoImg'
import { db, deleteMoodboard, saveMoodboard } from '../data/db'
import { PLANT_TYPE_LABELS, plantName, type Moodboard, type Plant, type PlantType } from '../data/types'
import { GROUPS, bloomColor, byName, druhu } from '../moodboard/data'

export default function MoodboardEditor() {
  const { id } = useParams()
  const nav = useNavigate()
  const mb = useLiveQuery(() => db.moodboards.get(id!), [id])
  const plants = useLiveQuery(() => db.plants.toArray(), [])
  const beds = useLiveQuery(() => db.beds.toArray(), [])
  const projects = useLiveQuery(() => db.projects.toArray(), [])
  const [q, setQ] = useState('')
  const [type, setType] = useState<PlantType | ''>('')
  const [adding, setAdding] = useState(false)

  const byId = useMemo(() => new Map((plants ?? []).filter((p) => !p.deleted).map((p) => [p.id, p])), [plants])

  if (mb === undefined || !plants) return <div className="page" />
  if (!mb || mb.deleted) return <div className="page"><p className="empty">Moodboard nenalezen.</p></div>

  const selected = new Set(mb.plantIds)
  const chosen = mb.plantIds.map((pid) => byId.get(pid)).filter(Boolean) as Plant[]
  const update = (patch: Partial<Moodboard>) => saveMoodboard({ ...mb, ...patch })
  const toggle = (pid: string) =>
    update({ plantIds: selected.has(pid) ? mb.plantIds.filter((x) => x !== pid) : [...mb.plantIds, pid] })

  async function addFromBed(bedId: string) {
    if (!bedId) return
    const pl = await db.plantings.where('bedId').equals(bedId).toArray()
    const ids = [...new Set(pl.filter((p) => !p.deleted).flatMap((p) => (p.mix ? p.mix.members.map((m) => m.plantId) : [p.plantId])))].filter((x) => !selected.has(x))
    if (ids.length) await update({ plantIds: [...mb!.plantIds, ...ids] })
  }

  async function addFromProject(pid: string) {
    const pr = pid && (await db.projects.get(pid))
    if (!pr) return
    const ids = pr.plantIds.filter((x) => byId.has(x) && !selected.has(x))
    if (ids.length) await update({ plantIds: [...mb!.plantIds, ...ids] })
  }

  const needle = q.trim().toLowerCase()
  const candidates = [...byId.values()]
    .filter((p) => !type || p.type === type)
    .filter((p) => !needle || [plantName(p), p.czechName].filter(Boolean).some((s) => s!.toLowerCase().includes(needle)))
    .sort(byName)

  return (
    <div className="page">
      <header className="pagehead">
        <button className="btn primary" disabled={!chosen.length} onClick={() => nav(`/moodboardy/${mb.id}/tisk`)}>
          Náhled a export
        </button>
      </header>

      <div className="panel">
        <div className="fields">
          <label className="field wide">
            <span>Název</span>
            <input value={mb.name} onChange={(e) => update({ name: e.target.value })} />
          </label>
          <label className="field wide">
            <span>Podtitulek v hlavičce (zahrada, klient…)</span>
            <input value={mb.subtitle ?? ''} onChange={(e) => update({ subtitle: e.target.value })} placeholder="Zahrada Novákovi" />
          </label>
        </div>
      </div>

      <div className="row">
        <button className="btn" onClick={() => setAdding((a) => !a)}>{adding ? 'Hotovo' : '+ Přidat z knihovny'}</button>
        <select className="btn" value="" onChange={(e) => addFromBed(e.target.value)}>
          <option value="">+ Přidat ze záhonu…</option>
          {(beds ?? []).filter((b) => !b.deleted).map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        {(projects ?? []).some((p) => !p.deleted) && (
          <select className="btn" value="" onChange={(e) => addFromProject(e.target.value)}>
            <option value="">+ Přidat z projektu…</option>
            {(projects ?? []).filter((p) => !p.deleted).map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        )}
      </div>

      {adding && (
        <div className="panel mbpick">
          <div className="row">
            <input className="search" placeholder="Hledat rostlinu…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
            <select value={type} onChange={(e) => setType(e.target.value as PlantType | '')}>
              <option value="">Všechny typy</option>
              {(Object.keys(PLANT_TYPE_LABELS) as PlantType[]).map((t) => (
                <option key={t} value={t}>{PLANT_TYPE_LABELS[t]}</option>
              ))}
            </select>
          </div>
          <ul className="mblist">
            {candidates.map((p) => (
              <li key={p.id}>
                <label>
                  <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
                  <span><i>{plantName(p)}</i> <small>{p.czechName}</small></span>
                </label>
              </li>
            ))}
            {!candidates.length && <li className="meta">Nic nenalezeno.</li>}
          </ul>
        </div>
      )}

      {!chosen.length && !adding && <p className="empty">Zatím žádné rostliny. Přidej je z knihovny nebo ze záhonu.</p>}

      {GROUPS.map((g) => {
        const list = chosen.filter((p) => p.type === g.type).sort(byName)
        if (!list.length) return null
        return (
          <section key={g.type} className="mbgroup">
            <h2>{g.label} · {druhu(list.length)}</h2>
            <div className="mbgrid">
              {list.map((p) => (
                <div key={p.id} className="mbitem">
                  <div className="mbthumb" style={p.photos[0] ? undefined : { background: bloomColor(p) }}>{p.photos[0] && <PhotoImg photo={p.photos[0]} />}</div>
                  <div className="mbname"><i>{plantName(p)}</i><small>{p.czechName}</small></div>
                  <button className="mbremove" aria-label="Odebrat" onClick={() => toggle(p.id)}>×</button>
                </div>
              ))}
            </div>
          </section>
        )
      })}

      <button
        className="btn danger"
        onClick={async () => {
          if (confirm('Smazat tento moodboard? Rostliny v knihovně zůstanou.')) {
            await deleteMoodboard(mb.id)
            nav('/moodboardy')
          }
        }}
      >
        Smazat moodboard
      </button>
    </div>
  )
}
