import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, newId, saveProject, toggleInProject } from '../data/db'
import { druhu } from '../moodboard/data'

/** Tlačítko + nad tlačítkem zpět: přidání rostliny do projektu (jako do playlistu). */
export default function AddToProject({ plantId }: { plantId: string }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const projects = useLiveQuery(() => db.projects.toArray(), [])
  const list = (projects ?? []).filter((p) => !p.deleted).sort((a, b) => b.updatedAt - a.updatedAt)
  const inCount = list.filter((p) => p.plantIds.includes(plantId)).length

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    await saveProject({ id: newId(), updatedAt: Date.now(), name: name.trim(), plantIds: [plantId] })
    setName('')
  }

  return (
    <>
      <button className={`backfab addfab${inCount ? ' on' : ''}`} onClick={() => setOpen(true)} aria-label="Přidat do projektu">
        {inCount ? (
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><path d="M6 12.5 10 16.5 18 8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
        )}
      </button>
      {open && (
        <div className="sheetbg" onClick={() => setOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Přidat do projektu</h2>
            {list.length === 0 && <p className="meta">Zatím nemáš žádný projekt. Založ první:</p>}
            <ul className="sheetlist">
              {list.map((p) => {
                const has = p.plantIds.includes(plantId)
                return (
                  <li key={p.id}>
                    <button className={has ? 'on' : ''} onClick={() => toggleInProject(p.id, plantId)}>
                      <span className="chk">{has ? '✓' : '+'}</span>
                      <span>
                        <strong>{p.name}</strong>
                        <small>{druhu(p.plantIds.length)}</small>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <form className="row" onSubmit={create}>
              <input className="search" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nový projekt…" />
              <button className="btn" disabled={!name.trim()}>Vytvořit a přidat</button>
            </form>
            <button className="btn primary sheetdone" onClick={() => setOpen(false)}>Hotovo</button>
          </div>
        </div>
      )}
    </>
  )
}
