import { useLiveQuery } from 'dexie-react-hooks'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PhotoImg, { Attribution, PhotoBadge } from '../components/PhotoImg'
import { illustrativeLabel, needsCheck } from '../data/autophoto'
import { db, deletePlant, savePlant } from '../data/db'
import AddToProject from '../components/AddToProject'
import {
  COLOR_SWATCH,
  LIGHT_LABELS,
  MOISTURE_LABELS,
  MONTHS,
  PLANT_TYPE_LABELS,
  categoryTone,
  ROLE_LABELS,
  SUITABILITY_LABELS,
  plantName,
  type Suitability,
  lc,
  WATER_LABELS,
  isWoodyType,
  suitabilityFor,
  CLIMBING_LABELS,
  sortCategories,
  treeSize,
  LIFESPAN_LABELS,
  habitatText,
} from '../data/types'

function Row({ k, children }: { k: string; children: ReactNode }) {
  if (children === undefined || children === null || children === '' || children === false) return null
  return (
    <>
      <dt>{k}</dt>
      <dd>{children}</dd>
    </>
  )
}

const SUIT_ROW = { stromoradi: 'Stromořadí', ulice: 'Ulice', parky: 'Parky', krajina: 'Volná krajina', zahrada: 'Zahrada' } as const
const suit = (s?: Suitability) => (s ? SUITABILITY_LABELS[s] : undefined)
const range = (r?: { min?: number; max?: number }, unit = 'cm') =>
  r && (r.min || r.max) ? `${[r.min, r.max].filter((x) => x != null).join('–').replace(/\./g, ',')} ${unit}` : undefined

export default function PlantDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const p = useLiveQuery(() => db.plants.get(id!), [id])
  if (p === undefined) return <div className="page">Načítám…</div>
  if (!p || p.deleted) return <div className="page">Rostlina nenalezena.</div>

  const woody = isWoodyType(p.type)
  const flags = [
    p.reblooms && 'remontuje',
    p.scent && 'voní',
    p.evergreen && 'stálezelená',
    p.winterInterest && 'zimní aspekt',
    p.beeFriendly && 'včelařsky cenná',
    p.toxic && 'jedovatá',
    p.invasive && 'invazní',
    p.dioecious && 'dvoudomá',
  ].filter(Boolean)

  return (
    <div className="page detail">
      <AddToProject plantId={p.id} />
      <header className="pagehead">
        <div>
          <h1 className="sci">
            {plantName(p)}
            {treeSize(p) && <span className="sizecat"> ({treeSize(p)})</span>}
            <button
              className={`starbtn${p.favorite ? ' on' : ''}`}
              title={p.favorite ? 'Odebrat z oblíbených' : 'Přidat do oblíbených'}
              onClick={() => savePlant({ ...p, favorite: !p.favorite })}
            >
              {p.favorite ? '★' : '☆'}
            </button>
          </h1>
          <p className="sub">
            {p.czechName} {p.family && `· ${p.family}`} · {PLANT_TYPE_LABELS[p.type] ?? p.type}
          </p>
          {!!p.categories?.length && (
            <p className="tags">
              {sortCategories(p.categories).map((c) => (
                <span key={c} className={`tag ${categoryTone(c)}`}>#{lc(c)}</span>
              ))}
            </p>
          )}
        </div>
        <div>
          <Link className="btn" to={`/rostlina/${p.id}/upravit`}>
            Upravit
          </Link>
        </div>
      </header>

      {p.photos.length > 0 && (
        <div className="gallery">
          {p.photos.map((ph) => (
            <figure key={ph.id}>
              <PhotoImg photo={ph} />
              <PhotoBadge plant={p} photo={ph} />
              {ph.taxon && (
                <small className="phtaxon">
                  Na fotce: <i>{ph.taxon}</i>
                  {illustrativeLabel(p, ph) ? ` (${illustrativeLabel(p, ph)}, ne přesně tato rostlina)` : ''}
                </small>
              )}
              <Attribution photo={ph} />
              {needsCheck(ph) && (
                <div className="row phcheck">
                  <button className="btn" onClick={() => savePlant({ ...p, photos: p.photos.map((x) => (x.id === ph.id ? { ...x, checked: true } : x)) })}>
                    Fotka sedí
                  </button>
                  <button className="btn" onClick={() => savePlant({ ...p, photos: p.photos.filter((x) => x.id !== ph.id) })}>
                    Odebrat
                  </button>
                </div>
              )}
            </figure>
          ))}
        </div>
      )}

      <div className="bloombar" aria-label="Doba kvetení">
        {MONTHS.map((m, i) => (
          <span key={m} className={p.bloomMonths.includes(i + 1) ? 'on' : ''} style={p.bloomMonths.includes(i + 1) && p.flowerColors[0] ? { background: COLOR_SWATCH[p.flowerColors[0]] } : undefined}>
            {m}
          </span>
        ))}
      </div>

      <dl className="props">
        {woody ? (
          <>
            <Row k={p.type === 'popinava' ? 'Délka výhonů' : 'Výška'}>{range(p.tree?.heightM, 'm')}</Row>
            <Row k={p.type === 'strom' ? 'Šířka koruny' : 'Šířka'}>{range(p.tree?.widthM, 'm')}</Row>
            <Row k="Roční přírůstek">{range(p.tree?.growthCm)}</Row>
            <Row k="Spon na živý plot">{p.tree?.hedgePerM && `${p.tree.hedgePerM} ks/m`}</Row>
            <Row k="Spon na plochu">{p.perM2 && `${p.perM2} ks/m²`}</Row>
          </>
        ) : (
          <>
            <Row k="Výška">{range(p.heightCm)}</Row>
            <Row k="Šířka trsu">{p.widthCm && `${p.widthCm} cm`}</Row>
            <Row k="Spon">{p.perM2 && `${p.perM2} ks/m²`}</Row>
          </>
        )}
        <Row k="Barva květu">{p.flowerColors.join(', ')}</Row>
        <Row k={woody ? 'Světlo' : 'Nároky na světlo'}>{p.light.map((l) => LIGHT_LABELS[l]).join(', ')}</Row>
        {woody ? (
          <>
            <Row k="Zálivka">{p.tree?.water && WATER_LABELS[p.tree.water]}</Row>
            <Row k="Typ půdy">{p.tree?.soils?.join(', ')}</Row>
          </>
        ) : (
          <Row k="Vlhkost půdy">{p.moisture.map((m) => MOISTURE_LABELS[m]).join(', ')}</Row>
        )}
        <Row k="Půda">{p.soil}</Row>
        <Row k="pH">{p.ph}</Row>
        <Row k="Mrazuvzdornost">{p.usdaZone && `USDA ${p.usdaZone}`}</Row>
        {!woody && <Row k="Stanovištní okruh">{habitatText(p)}</Row>}
        <Row k="Role v záhonu">{p.roles.map((r) => ROLE_LABELS[r]).join(', ')}</Row>
        <Row k="Habitus">{p.habit}</Row>
        <Row k="Barva listu">{p.leafColor}</Row>
        <Row k="Vlastnosti">{flags.join(', ')}</Row>
        <Row k="Použití">{p.uses}</Row>
        <Row k="Choroby a škůdci">{p.pests}</Row>
        <Row k="Synonyma">{p.synonyms?.join(', ')}</Row>
        <Row k="Štítky">{p.tags?.join(', ')}</Row>
      </dl>

      {p.tree && (
        <>
          <h2>{p.type === 'popinava' ? 'Popínavka' : p.type === 'ker' ? 'Keř' : 'Strom'}</h2>
          <dl className="props">
            {p.type === 'popinava' ? (
              <>
                <Row k="Způsob pnutí">{p.tree.climbing && CLIMBING_LABELS[p.tree.climbing]}</Row>
                <Row k="Potřebuje oporu">{p.tree.needsSupport != null && (p.tree.needsSupport ? 'ano' : 'ne')}</Row>
              </>
            ) : (
              <Row k={p.type === 'ker' ? 'Tvar' : 'Tvar koruny'}>{p.tree.crownShape}</Row>
            )}
            <Row k="Životnost">{p.tree.lifespan && LIFESPAN_LABELS[p.tree.lifespan]}</Row>
            {suitabilityFor(p.type).map((k) => (
              <Row key={k} k={SUIT_ROW[k]}>{suit(p.tree?.suitability?.[k])}</Row>
            ))}
            <Row k="Sucho">{suit(p.tree.climate?.sucho)}</Row>
            <Row k="Horko">{suit(p.tree.climate?.horko)}</Row>
            <Row k="Městské klima">{suit(p.tree.climate?.mestskeKlima)}</Row>
            {p.type === 'strom' && <Row k="Klimastrom">{p.tree.climate?.klimastrom && 'ano'}</Row>}
            <Row k="Zdroj hodnocení">{p.tree.climate?.zdrojHodnoceni}</Row>
            <Row k="Kořeny">{p.tree.roots}</Row>
          </dl>
        </>
      )}

      {p.notes && (
        <>
          <h2>Poznámky</h2>
          <p className="notes">{p.notes}</p>
        </>
      )}

      {p.sources.length > 0 && (
        <>
          <h2>Zdroje</h2>
          <ul>
            {p.sources.map((s, i) => (
              <li key={i}>
                {s.url ? (
                  <a href={s.url} target="_blank" rel="noreferrer">
                    {s.title || s.url}
                  </a>
                ) : (
                  s.title
                )}
                {s.date && <small> ({s.date})</small>}
              </li>
            ))}
          </ul>
        </>
      )}

      <button
        className="btn danger"
        onClick={async () => {
          if (confirm('Opravdu smazat tuto rostlinu?')) {
            await deletePlant(p.id)
            nav('/')
          }
        }}
      >
        Smazat rostlinu
      </button>
    </div>
  )
}
