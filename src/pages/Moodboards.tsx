import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router-dom'
import { db, newId, saveMoodboard } from '../data/db'
import { druhu } from '../moodboard/data'

export default function Moodboards() {
  const moodboards = useLiveQuery(() => db.moodboards.toArray(), [])
  const nav = useNavigate()

  async function create() {
    const id = newId()
    await saveMoodboard({ id, updatedAt: Date.now(), name: 'Nový moodboard', plantIds: [] })
    nav(`/moodboardy/${id}`)
  }
  const list = (moodboards ?? []).filter((m) => !m.deleted).sort((a, b) => b.updatedAt - a.updatedAt)

  return (
    <div className="page">
      <header className="pagehead">
        <h1>Moodboardy a palety kvetení</h1>
        <button className="btn primary" onClick={create}>+ Nový moodboard</button>
      </header>
      {moodboards && list.length === 0 && (
        <p className="empty">Zatím žádný moodboard. Vyber rostliny z knihovny a exportuj je na A3 s paletou kvetení.</p>
      )}
      <div className="grid">
        {list.map((m) => (
          <Link key={m.id} to={`/moodboardy/${m.id}`} className="card">
            <div className="cardbody">
              <strong>{m.name}</strong>
              <span className="meta">{[m.subtitle, druhu(m.plantIds.length)].filter(Boolean).join(' · ')}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
