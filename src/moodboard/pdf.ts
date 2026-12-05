/** Vytvoří PDF (A3 na šířku) ze stránek moodboardu přímo v prohlížeči – funguje i v aplikaci z plochy iPadu. */
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='

export async function exportSheetsPdf(sheets: HTMLElement[], fileName: string, onProgress?: (done: number, total: number) => void) {
  const [{ jsPDF }, { toJpeg }] = await Promise.all([import('jspdf'), import('html-to-image')])
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3', compress: true })
  for (let i = 0; i < sheets.length; i++) {
    onProgress?.(i, sheets.length)
    const el = sheets[i]
    const w = el.offsetWidth
    const h = el.offsetHeight
    const data = await toJpeg(el, {
      quality: 0.92,
      pixelRatio: 3508 / w, // cca 210 dpi na A3
      width: w,
      height: h,
      backgroundColor: '#ffffff',
      style: { zoom: '1', margin: '0', boxShadow: 'none' },
      imagePlaceholder: PIXEL,
    })
    if (i > 0) pdf.addPage('a3', 'landscape')
    pdf.addImage(data, 'JPEG', 0, 0, 420, 297, undefined, 'FAST')
  }
  onProgress?.(sheets.length, sheets.length)
  const blob = pdf.output('blob')
  const file = new File([blob], fileName, { type: 'application/pdf' })
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: fileName })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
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
}
