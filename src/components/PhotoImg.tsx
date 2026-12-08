import { useEffect, useState } from 'react'
import type { Photo, Plant } from '../data/types'
import { illustrativeLabel, needsCheck } from '../data/autophoto'

/** Zobrazí fotku z URL nebo z vlastního souboru uloženého v zařízení. */
export default function PhotoImg({ photo, className, eager }: { photo: Photo; className?: string; eager?: boolean }) {
  const [src, setSrc] = useState(photo.blob ? '' : photo.url)
  useEffect(() => {
    if (!photo.blob) {
      setSrc(photo.url)
      return
    }
    const u = URL.createObjectURL(photo.blob)
    setSrc(u)
    return () => URL.revokeObjectURL(u)
  }, [photo])
  return src ? <img className={className} src={src} alt="" loading={eager ? 'eager' : 'lazy'} /> : null
}

export function Attribution({ photo }: { photo: Photo }) {
  const parts = [photo.author, photo.license, photo.source].filter(Boolean).join(' · ')
  if (!parts) return null
  return (
    <small className="attr">
      {photo.sourceUrl ? (
        <a href={photo.sourceUrl} target="_blank" rel="noreferrer">
          {parts}
        </a>
      ) : (
        parts
      )}
    </small>
  )
}

/** Štítek v rohu fotky: ilustrační fotka druhu/rodu, nebo fotka ke kontrole. */
export function PhotoBadge({ plant, photo }: { plant: Pick<Plant, 'cultivar' | 'species'>; photo?: Photo }) {
  if (!photo) return null
  const ill = illustrativeLabel(plant, photo)
  const chk = needsCheck(photo)
  if (!ill && !chk) return null
  return <span className={`phbadge${chk ? ' check' : ''}`}>{[ill, chk && 'ke kontrole'].filter(Boolean).join(' · ')}</span>
}
