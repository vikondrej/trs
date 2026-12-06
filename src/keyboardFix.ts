/** iPad/iPhone: při psaní nebo výběru v rozbalovacím seznamu iOS posune stránku a spodní lišta
 *  (position: fixed) zůstane viset uprostřed obrazovky. Lištu proto při aktivním poli schováme
 *  a po opuštění pole donutíme Safari přepočítat rozložení. */
const isField = (el: EventTarget | null) => {
  if (!(el instanceof HTMLElement)) return false
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true
  if (el instanceof HTMLInputElement) return !['checkbox', 'radio', 'button', 'submit', 'range', 'color', 'file'].includes(el.type)
  return el.isContentEditable
}

export function installKeyboardFix() {
  const root = document.documentElement
  let t: number | undefined
  document.addEventListener('focusin', (e) => {
    if (!isField(e.target)) return
    clearTimeout(t)
    root.classList.add('field-focus')
  })
  document.addEventListener('focusout', (e) => {
    if (!isField(e.target)) return
    clearTimeout(t)
    t = window.setTimeout(() => {
      if (isField(document.activeElement)) return
      root.classList.remove('field-focus')
      window.scrollTo(window.scrollX, window.scrollY)
    }, 120)
  })
  window.visualViewport?.addEventListener('resize', () => {
    if (!isField(document.activeElement)) window.scrollTo(window.scrollX, window.scrollY)
  })
}
