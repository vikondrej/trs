import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PhotoImg from '../components/PhotoImg'
import { db, deleteProject, newId, saveBed, saveMoodboard, saveProject } from '../data/db'
import { rectShape } from '../data/planner'
import { plantName, type Plant, type Project } from '../data/types'
import { GROUPS, bloomColor, byName, druhu } from '../moodboard/data'

export default function ProjectDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const pr = useLiveQuery(() => db.projects.get(id!), [id])
  const plants = useLiveQuery(() => db.plants.toArray(), [])
  const byId = useMemo(() => new Map((plants ?? []).filter((p) => !p.deleted).map((p) => [p.id, p])), [plants])

  if (pr === undefined || !plants) return <div className="page" />
  if (!pr || pr.deleted) return <div className="page"><p className="empty">Projekt nenalezen.</p></div>

  const chosen = pr.plantIds.map((pid) => byId.get(pid)).filter(Boolean) as Plant[]
  const update = (patch: Partial<Project>) => saveProject({ ...pr, ...patch })
  const remove = (pid: string) => update({ plantIds: pr.plantIds.filter((x) => x !== pid) })

  async function toBed() {
    const bid = newId()
    await saveBed({ id: bid, updatedAt: Date.now(), name: pr!.name, shape: rectShape(4, 2), light: 'slunce', moisture: 'cerstva', projectId: pr!.id })
    nav(`/zahony/${bid}`)
  }
  async function toMoodboard() {
    const mid = newId()
    await saveMoodboard({ id: mid, updatedAt: Date.now(), name: pr!.name, plantIds: chosen.map((p) => p.id) })
    nav(`/moodboardy/${mid}`)
  }

  return (
    <div className="page">
      <div className="panel">
        <div className="fields">
          <label className="field wide">
            <span>Název projektu</span>
            <input value={pr.name} onChange={(e) => update({ name: e.target.value })} />
          </label>
        </div>
      </div>

      <div className="row">
        <button className="btn primary" disabled={!chosen.length} onClick={toBed}>Navrhnout záhon v plánovači</button>
        <button className="btn primary" disabled={!chosen.length} onClick={toMoodboard}>Vytvořit moodboard</button>
        <Link className="btn" to="/">+ Přidat z knihovny</Link>
      </div>

      {!chosen.length && (
        <p className="empty">
          Projekt je zatím prázdný. V knihovně otevři rostlinu a tlačítkem + ji přidej do projektu „{pr.name}“.
        </p>
      )}

      {chosen.length > 0 && <p className="meta">{druhu(chosen.length)} v projektu</p>}

      {GROUPS.map((g) => {
        const list = chosen.filter((p) => p.type === g.type).sort(byName)
        if (!list.length) return null
        return (
          <section key={g.type} className="mbgroup">
            <h2>{g.label} · {druhu(list.length)}</h2>
            <div className="mbgrid">
              {list.map((p) => (
                <div key={p.id} className="mbitem">
                  <Link to={`/rostlina/${p.id}`} className="mblink">
                    <div className="mbthumb" style={p.photos[0] ? undefined : { background: bloomColor(p) }}>{p.photos[0] && <PhotoImg photo={p.photos[0]} />}</div>
                    <div className="mbname"><i>{plantName(p)}</i><small>{p.czechName}</small></div>
                  </Link>
                  <button className="mbremove" aria-label="Odebrat z projektu" onClick={() => remove(p.id)}>×</button>
                </div>
              ))}
            </div>
          </section>
        )
      })}

      <button
        className="btn danger"
        onClick={async () => {
          if (confirm('Smazat tento projekt? Rostliny v knihovně, záhony i moodboardy zůstanou.')) {
            await deleteProject(pr.id)
            nav('/projekty')
          }
        }}
      >
        Smazat projekt
      </button>
    </div>
  )
}
