import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import PhotoImg from '../components/PhotoImg'
import { db, savePlant } from '../data/db'
import { needsCheck } from '../data/autophoto'
import { plantName, type Plant } from '../data/types'

/** Fronta automaticky doplněných fotek, u kterých si shodou nejsme jistí. */
export default function PhotoCheck() {
  const plants = useLiveQuery(() => db.plants.toArray(), [])
  const list = (plants ?? [])
    .filter((p) => !p.deleted && p.photos[0] && needsCheck(p.photos[0]))
    .sort((a, b) => plantName(a).localeCompare(plantName(b), 'cs'))

  const keep = (p: Plant) => savePlant({ ...p, photos: p.photos.map((x, i) => (i === 0 ? { ...x, checked: true } : x)) })
  const remove = (p: Plant) => savePlant({ ...p, photos: p.photos.slice(1) })

  return (
    <div className="page">
      <header className="pagehead">
        <h1>Fotky ke kontrole</h1>
      </header>
      <p className="hint">
        Fotky kultivaru nalezené podle názvu souboru a fotky jen na úrovni rodu. „Sedí“ fotku ponechá, „Odebrat“ ji smaže a rostlina
        zůstane bez fotky (automatické hledání ji už znovu nezkusí).
      </p>
      {plants && !list.length && <p className="empty">Nic ke kontrole.</p>}
      <div className="checkgrid">
        {list.map((p) => {
          const ph = p.photos[0]
          return (
            <div key={p.id} className="card">
              <PhotoImg photo={ph} />
              <div className="cardbody">
                <Link to={`/rostlina/${p.id}`}><strong className="sci">{plantName(p)}</strong></Link>
                <small>
                  Na fotce: <i>{ph.taxon ?? '?'}</i> · {ph.match === 'rod' ? 'jen rod' : 'kultivar podle názvu souboru'}
                </small>
                <small className="attr">{[ph.source, ph.license].filter(Boolean).join(' · ')}</small>
                <div className="row">
                  <button className="btn primary" onClick={() => keep(p)}>Sedí</button>
                  <button className="btn" onClick={() => remove(p)}>Odebrat</button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
