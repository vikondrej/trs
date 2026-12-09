import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PhotoImg from '../components/PhotoImg'
import { db, newId, saveProject } from '../data/db'
import { druhu } from '../moodboard/data'

export default function Projects() {
  const projects = useLiveQuery(() => db.projects.toArray(), [])
  const plants = useLiveQuery(() => db.plants.toArray(), [])
  const nav = useNavigate()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')

  async function create(e: React.FormEvent) {
    e.preventDefault()
    const id = newId()
    await saveProject({ id, updatedAt: Date.now(), name: name.trim() || 'Nový projekt', plantIds: [] })
    nav(`/projekty/${id}`)
  }
  const byId = new Map((plants ?? []).filter((p) => !p.deleted).map((p) => [p.id, p]))
  const list = (projects ?? []).filter((p) => !p.deleted).sort((a, b) => b.updatedAt - a.updatedAt)

  return (
    <div className="page">
      <header className="pagehead">
        <h1>Projekty</h1>
        {!creating && (
          <button className="btn primary" onClick={() => setCreating(true)}>+ Nový projekt</button>
        )}
      </header>

      {creating && (
        <form className="panel" onSubmit={create}>
          <div className="fields">
            <label className="field wide">
              <span>Název projektu</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Zahrada Novákovi" autoFocus />
            </label>
          </div>
          <div className="row">
            <button className="btn primary">Vytvořit</button>
            <button type="button" className="btn" onClick={() => setCreating(false)}>Zrušit</button>
          </div>
        </form>
      )}

      {projects && list.length === 0 && !creating && (
        <p className="empty">
          Zatím žádný projekt. Založ projekt a pak v knihovně přidávej rostliny tlačítkem + na kartě rostliny.
        </p>
      )}

      <div className="grid">
        {list.map((pr) => {
          const ps = pr.plantIds.map((id) => byId.get(id)).filter((p) => p && p.photos[0]).slice(0, 4)
          const n = pr.plantIds.filter((id) => byId.has(id)).length
          return (
            <Link key={pr.id} to={`/projekty/${pr.id}`} className="card">
              <div className="prthumbs">
                {ps.map((p) => <PhotoImg key={p!.id} photo={p!.photos[0]} />)}
              </div>
              <div className="cardbody">
                <strong>{pr.name}</strong>
                <span className="meta">{druhu(n)}</span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
