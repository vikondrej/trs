import { useEffect, useState } from 'react'
import type { Photo } from '../data/types'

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
