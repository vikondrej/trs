/** Vytvoří PDF (A3 na šířku) ze stránek moodboardu přímo v prohlížeči – funguje i v aplikaci z plochy iPadu.
 *  Stránka (text, pruhy) se vykreslí jako obrázek bez fotek; fotky se stáhnou zvlášť a vloží do PDF samostatně,
 *  protože Safari fotky uvnitř vykreslené stránky spolehlivě nezobrazí. */

const PHOTO_PX = 760 // cca 310 dpi na čtverci 61,8 mm

async function loadImage(src: string): Promise<HTMLImageElement> {
  let url = src
  let revoke = false
  if (!src.startsWith('blob:') && !src.startsWith('data:')) {
    let res: Response | undefined
    try {
      res = await fetch(src, { mode: 'cors', cache: 'no-cache' })
    } catch {
      res = undefined
    }
    if (!res?.ok) {
      // záloha: veřejný obrázkový proxy server, který povoluje CORS
      res = await fetch(`https://images.weserv.nl/?url=${encodeURIComponent(src)}&w=1200&output=jpg`, { mode: 'cors' })
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    url = URL.createObjectURL(await res.blob())
    revoke = true
  }
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return img
  } finally {
    if (revoke) setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

/** Ořízne fotku na poměr stran rámečku (jako object-fit: cover) a vrátí JPEG. */
async function photoJpeg(src: string, ratio: number): Promise<string> {
  const img = await loadImage(src)
  const w = PHOTO_PX
  const h = Math.round(PHOTO_PX / ratio)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const dw = img.naturalWidth * s
  const dh = img.naturalHeight * s
  g.fillStyle = '#fff'
  g.fillRect(0, 0, w, h)
  g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh)
  return c.toDataURL('image/jpeg', 0.9)
}

export async function exportSheetsPdf(sheets: HTMLElement[], fileName: string, onProgress?: (done: number, total: number) => void) {
  const [{ jsPDF }, { toJpeg }] = await Promise.all([import('jspdf'), import('html-to-image')])
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3', compress: true })
  let failed = 0
  for (let i = 0; i < sheets.length; i++) {
    onProgress?.(i, sheets.length)
    const el = sheets[i]
    const w = el.offsetWidth
    const h = el.offsetHeight
    const opts = {
      quality: 0.92,
      pixelRatio: 3508 / w, // cca 210 dpi na A3
      width: w,
      height: h,
      backgroundColor: '#ffffff',
      style: { zoom: '1', margin: '0', boxShadow: 'none' },
      filter: (n: Node) => !(n instanceof HTMLImageElement),
    }
    await toJpeg(el, opts) // Safari: první průchod občas vynechá písmo, druhý je spolehlivý
    const page = await toJpeg(el, opts)
    if (i > 0) pdf.addPage('a3', 'landscape')
    pdf.addImage(page, 'JPEG', 0, 0, 420, 297, undefined, 'FAST')

    // Fotky – pozice v mm podle rámečku na stránce
    const sr = el.getBoundingClientRect()
    const mm = 420 / sr.width
    for (const img of Array.from(el.querySelectorAll('img'))) {
      const box = (img.parentElement ?? img).getBoundingClientRect()
      const src = img.currentSrc || img.src
      if (!src || box.width === 0) continue
      try {
        const data = await photoJpeg(src, box.width / box.height)
        pdf.addImage(data, 'JPEG', (box.left - sr.left) * mm, (box.top - sr.top) * mm, box.width * mm, box.height * mm, undefined, 'FAST')
      } catch {
        failed++
      }
    }
  }
  onProgress?.(sheets.length, sheets.length)
  const blob = pdf.output('blob')
  const file = new File([blob], fileName, { type: 'application/pdf' })
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: fileName })
      return failed
    } catch (e) {
      if ((e as Error).name === 'AbortError') return failed
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return failed
}
