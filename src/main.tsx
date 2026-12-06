import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { applyTheme } from './theme'

applyTheme()
import App from './App.tsx'
import { installKeyboardFix } from './keyboardFix'
import { startSync } from './data/sync'
import { fixNonUuidIds } from './data/db'
import { registerSW } from 'virtual:pwa-register'

fixNonUuidIds()
  .catch(() => {})
  .finally(() => startSync())

// Hledání nové verze: při startu, při návratu do aplikace a každých 10 minut.
// autoUpdate novou verzi hned aktivuje a stránku znovu načte.
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return
    const check = () => {
      if (navigator.onLine) reg.update().catch(() => {})
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check()
    })
    setInterval(check, 10 * 60 * 1000)
  },
})

installKeyboardFix()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
