import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PhotoImg from '../components/PhotoImg'
import { exportSheetsPdf } from '../moodboard/pdf'
import { db } from '../data/db'
import { MONTHS, plantName, type Light, type Moisture, type Plant } from '../data/types'
import {
  GROUPS,
  IMAGES_PER_PAGE,
  ROWS_PER_PALETTE,
  bloomColor,
  bloomRuns,
  needsOutline,
  byName,
  chunk,
  druhu,
  heightText,
  today,
} from '../moodboard/data'

const PAGE_W_PX = (420 / 25.4) * 96

function Head({ title, subtitle, count, page, legend }: { title: string; subtitle?: string; count: number; page: string; legend?: boolean }) {
  return (
    <header className="mb-head">
      <h1>{title}</h1>
      <div className="mb-meta">
        {[subtitle, today()].filter(Boolean).join(' · ')}
        <br />
        {druhu(count)}
        {page && ` · ${page}`}
        {legend && <Legend />}
      </div>
    </header>
  )
}

function SunIcon({ l }: { l: Light }) {
  return (
    <svg viewBox="0 0 12 12" className="mb-sun">
      {l === 'slunce' && <circle cx="6" cy="6" r="5" fill="currentColor" />}
      {l === 'snasi_slunce' && (
        <>
          <circle cx="6" cy="6" r="5" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="1.6 1.2" />
          <circle cx="6" cy="6" r="2.6" fill="currentColor" />
        </>
      )}
      {l !== 'slunce' && l !== 'snasi_slunce' && <circle cx="6" cy="6" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.2" />}
      {l === 'polostin' && <path d="M6 1a5 5 0 0 1 0 10z" fill="currentColor" />}
    </svg>
  )
}

const MOIST: Moisture[] = ['sucha', 'cerstva', 'vlhka', 'mokra']
function Drops({ m }: { m: Moisture[] }) {
  return (
    <span className="mb-drops">
      {MOIST.map((x) => (
        <i key={x} className={m.includes(x) ? 'on' : ''} />
      ))}
    </span>
  )
}

/** U dřevin se kapky berou ze zálivky (málo / středně / hodně). */
function woodyDrops(p: Plant): Moisture[] {
  if (p.type !== 'strom' && p.type !== 'ker') return p.moisture
  const w = p.tree?.water
  if (!w) return p.moisture
  return [({ malo: 'sucha', stredne: 'cerstva', hodne: 'vlhka' } as const)[w]]
}

function Legend() {
  return (
    <div className="mb-legend">
      <SunIcon l="slunce" /> slunce <SunIcon l="polostin" /> polostín <SunIcon l="stin" /> stín <SunIcon l="snasi_slunce" /> snáší i slunce
      <span className="mb-sep" />
      <Drops m={['sucha']} /> suchá → <Drops m={['mokra']} /> mokrá půda
    </div>
  )
}

function ImagePage({ plants, title, subtitle, count, page }: { plants: Plant[]; title: string; subtitle?: string; count: number; page: string }) {
  return (
    <section className="mb-sheet">
      <Head title={title} subtitle={subtitle} count={count} page={page} />
      <div className="mb-images">
        {plants.map((p) => (
          <figure key={p.id}>
            <div className={`mb-sq${!p.photos[0] && needsOutline(p) ? ' outline' : ''}`} style={p.photos[0] ? undefined : { background: bloomColor(p) }}>
              {p.photos[0] && <PhotoImg photo={p.photos[0]} eager />}
            </div>
            <figcaption>
              <i>{plantName(p)}</i>
              <span>{p.czechName}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}

function PalettePage({ plants, title, subtitle, count, page }: { plants: Plant[]; title: string; subtitle?: string; count: number; page: string }) {
  return (
    <section className="mb-sheet">
      <Head title={title} subtitle={subtitle} count={count} page={page} legend />
      <div className="mb-pal">
        <div className="mb-row mb-th">
          <div>ROSTLINA</div>
          <div className="mb-months">{MONTHS.map((m) => <div key={m}>{m}</div>)}</div>
          <div className="c">VÝŠKA</div>
          <div>STANOVIŠTĚ</div>
        </div>
        {plants.map((p) => (
          <div key={p.id} className="mb-row">
            <div className="mb-n">
              <i>{plantName(p)}</i>
              {p.czechName && <span> · {p.czechName}</span>}
            </div>
            <div className="mb-months mb-track">
              {bloomRuns(p.bloomMonths).map(([a, b]) => (
                <div key={a} className={`mb-bar${needsOutline(p) ? ' outline' : ''}`} style={{ gridColumn: `${a} / ${b + 1}`, background: bloomColor(p) }} />
              ))}
            </div>
            <div className="c">{heightText(p)}</div>
            <div className="mb-site">
              {p.light.map((l) => <SunIcon key={l} l={l} />)}
              {woodyDrops(p).length > 0 && <Drops m={woodyDrops(p)} />}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function MoodboardPrint() {
  const { id } = useParams()
  const mb = useLiveQuery(() => db.moodboards.get(id!), [id])
  const plants = useLiveQuery(() => db.plants.toArray(), [])
  const wrap = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const [progress, setProgress] = useState<string | null>(null)

  async function savePdf() {
    const el = wrap.current
    if (!el || !mb) return
    setProgress('')
    try {
      const sheets = Array.from(el.querySelectorAll<HTMLElement>('.mb-sheet'))
      const name = `${(mb.name || 'moodboard').replace(/[\\/:*?"<>|]+/g, '-').trim()}.pdf`
      const failed = await exportSheetsPdf(sheets, name, (d, t) => setProgress(`${d}/${t}`))
      if (failed) alert(`${failed} ${failed === 1 ? 'fotku' : failed < 5 ? 'fotky' : 'fotek'} se nepodařilo stáhnout, v PDF po nich zůstal prázdný čtverec.`)
    } catch (e) {
      alert('PDF se nepodařilo vytvořit: ' + (e as Error).message)
    } finally {
      setProgress(null)
    }
  }

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(() => setZoom(Math.min(1, el.clientWidth / PAGE_W_PX)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [mb])

  useEffect(() => {
    document.documentElement.classList.add('printing-moodboard')
    return () => document.documentElement.classList.remove('printing-moodboard')
  }, [])

  if (!mb || !plants) return <div className="page" />
  const byId = new Map(plants.filter((p) => !p.deleted).map((p) => [p.id, p]))
  const chosen = mb.plantIds.map((x) => byId.get(x)).filter(Boolean) as Plant[]

  const sheets: React.ReactNode[] = []
  for (const g of GROUPS) {
    const list = chosen.filter((p) => p.type === g.type).sort(byName)
    if (!list.length) continue
    const img = chunk(list, IMAGES_PER_PAGE)
    img.forEach((part, i) =>
      sheets.push(
        <ImagePage key={`${g.type}-i${i}`} plants={part} title={g.title} subtitle={mb.subtitle} count={list.length} page={img.length > 1 ? `${i + 1}/${img.length}` : ''} />,
      ),
    )
    const pal = chunk(list, ROWS_PER_PALETTE)
    pal.forEach((part, i) =>
      sheets.push(
        <PalettePage key={`${g.type}-p${i}`} plants={part} title={`Paleta kvetení – ${g.label.toLowerCase()}`} subtitle={mb.subtitle} count={list.length} page={pal.length > 1 ? `${i + 1}/${pal.length}` : ''} />,
      ),
    )
  }

  return (
    <div className="mb-print">
      <div className="mb-toolbar">
        <Link to={`/moodboardy/${mb.id}`} className="btn link">← Zpět</Link>
        <span className="meta">{sheets.length} {sheets.length === 1 ? 'strana' : sheets.length < 5 ? 'strany' : 'stran'} A3 na šířku</span>
        <button className="btn" onClick={() => window.print()}>Tisk</button>
        <button className="btn primary" disabled={progress !== null} onClick={savePdf}>
          {progress === null ? 'Uložit PDF' : `Připravuji PDF… ${progress}`}
        </button>
      </div>
      <div className="mb-sheets" ref={wrap} style={{ ['--mbzoom' as string]: zoom }}>
        {sheets}
      </div>
    </div>
  )
}
