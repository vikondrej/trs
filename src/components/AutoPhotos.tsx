import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../data/db'
import { illustrativeLabel, needsCheck, runAutoPhotos, type AutoProgress } from '../data/autophoto'
import { isWoodyType, type PlantType } from '../data/types'

/** Nastavení → automatické doplnění fotek. */
export default function AutoPhotos() {
  const plants = useLiveQuery(() => db.plants.toArray(), [])
  const [perennials, setPerennials] = useState(true)
  const [woody, setWoody] = useState(true)
  const [allowGenus, setAllowGenus] = useState(true)
  const [retry, setRetry] = useState(false)
  const [prog, setProg] = useState<AutoProgress | null>(null)
  const [running, setRunning] = useState(false)
  const abort = useRef<AbortController | null>(null)

  const live = (plants ?? []).filter((p) => !p.deleted)
  const stats = {
    presna: live.filter((p) => p.photos[0] && !illustrativeLabel(p, p.photos[0]) && !needsCheck(p.photos[0])).length,
    ilustracni: live.filter((p) => p.photos[0] && illustrativeLabel(p, p.photos[0])).length,
    kontrola: live.filter((p) => p.photos[0] && needsCheck(p.photos[0])).length,
    bez: live.filter((p) => !p.photos.length).length,
    nezkousene: live.filter((p) => !p.photos.length && !p.photoAutoAt).length,
  }

  async function start() {
    const types: PlantType[] = [
      ...(perennials ? (['trvalka', 'jina'] as PlantType[]) : []),
      ...(woody ? (['strom', 'ker', 'popinava'] as PlantType[]).filter(isWoodyType) : []),
    ]
    if (!types.length) return
    const ac = new AbortController()
    abort.current = ac
    setRunning(true)
    let lock: WakeLockSentinel | undefined
    try {
      lock = await navigator.wakeLock?.request('screen')
    } catch {
      /* nepodporováno */
    }
    try {
      await runAutoPhotos({ types, allowGenus, retry }, setProg, ac.signal)
    } finally {
      lock?.release().catch(() => {})
      setRunning(false)
    }
  }

  const pct = prog && prog.total ? Math.round((prog.done / prog.total) * 100) : 0
  const eta = prog && prog.total ? Math.ceil(((prog.total - prog.done) * 1.6) / 60) : 0

  return (
    <div className="autoph">
      <p className="hint">
        Doplní fotku rostlinám, které žádnou nemají. Nejdřív hledá přesnou fotku kultivaru (Wikimedia Commons, název souboru musí
        obsahovat rod i kultivar), potom fotku druhu (iNaturalist, Commons) a nakonec rodu. Fotka druhu nebo rodu dostane štítek
        „ilustrační“. Fotky kultivaru podle názvu souboru a fotky rodu se zařadí ke kontrole.
      </p>
      <div className="stats">
        <div><b>{stats.presna}</b>přesná fotka</div>
        <div><b>{stats.ilustracni}</b>ilustrační</div>
        <div><b>{stats.kontrola}</b>ke kontrole</div>
        <div><b>{stats.bez}</b>bez fotky{stats.bez !== stats.nezkousene ? ` (${stats.nezkousene} nezkoušeno)` : ''}</div>
      </div>
      <label className="check"><input type="checkbox" checked={perennials} disabled={running} onChange={(e) => setPerennials(e.target.checked)} /> trvalky a ostatní</label>
      <label className="check"><input type="checkbox" checked={woody} disabled={running} onChange={(e) => setWoody(e.target.checked)} /> stromy, keře, popínavky</label>
      <label className="check"><input type="checkbox" checked={allowGenus} disabled={running} onChange={(e) => setAllowGenus(e.target.checked)} /> když není druh, použít fotku rodu</label>
      <label className="check"><input type="checkbox" checked={retry} disabled={running} onChange={(e) => setRetry(e.target.checked)} /> zkusit znovu i rostliny, u kterých se minule nic nenašlo</label>
      <div className="row">
        {!running ? (
          <button className="btn primary" onClick={start}>Doplnit fotky</button>
        ) : (
          <button className="btn" onClick={() => abort.current?.abort()}>Zastavit</button>
        )}
        {stats.kontrola > 0 && <Link className="btn" to="/fotky-kontrola">Zkontrolovat ({stats.kontrola})</Link>}
      </div>
      {prog && (
        <div>
          <progress max={prog.total || 1} value={prog.done} />
          <p className="hint">
            {prog.done} / {prog.total} ({pct} %){running && prog.total > prog.done ? ` · zbývá asi ${eta} min` : ''}
            {prog.current ? ` · ${prog.current}` : ''}
            <br />
            kultivar {prog.found.kultivar} · druh {prog.found.druh} · rod {prog.found.rod} · nenalezeno {prog.none}
            {prog.errors ? ` · chyby ${prog.errors}` : ''}
          </p>
        </div>
      )}
      <p className="hint">
        Běží v tomhle zařízení, nech aplikaci otevřenou (obrazovka se nezhasne). Když ji zavřeš, příště naváže tam, kde skončila.
      </p>
    </div>
  )
}
