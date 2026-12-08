import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { findDuplicates, mergeGroup, type DupGroup } from '../data/dedupe'

export default function Duplicates() {
  const [groups, setGroups] = useState<DupGroup[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const load = () => findDuplicates().then(setGroups)
  useEffect(() => {
    load()
  }, [])
  async function mergeAll() {
    if (!groups) return
    setBusy(true)
    for (const g of groups) await mergeGroup(g)
    setMsg(`Sloučeno: ${groups.length}`)
    setBusy(false)
    load()
  }
  if (!groups) return <p className="muted">Hledám…</p>
  return (
    <div>
      {groups.length === 0 ? (
        <p className="muted">{msg || 'Žádné duplicitní dřeviny.'}</p>
      ) : (
        <>
          <p className="muted">
            Dřeviny se stejným vědeckým názvem. Sloučením vznikne jedna karta: spojí se kategorie, zdroje, fotky a poznámky,
            záhony a palety se přepojí na ni.
          </p>
          <ul className="duplist">
            {groups.map((g) => (
              <li key={g.key}>
                <strong>{g.name}</strong>{' '}
                {g.plants.map((p, i) => (
                  <span key={p.id}>
                    {i > 0 && ' · '}
                    <Link to={`/rostlina/${p.id}`}>
                      karta {i + 1} ({p.photos.length} fot., upraveno {new Date(p.updatedAt).toLocaleDateString('cs')})
                    </Link>
                  </span>
                ))}
              </li>
            ))}
          </ul>
          <button className="btn primary" disabled={busy} onClick={mergeAll}>
            {busy ? 'Slučuji…' : `Sloučit vše (${groups.length})`}
          </button>
        </>
      )}
    </div>
  )
}
