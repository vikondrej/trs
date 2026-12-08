import { useEffect, useState } from 'react'
import Account from '../components/Account'
import AutoPhotos from '../components/AutoPhotos'
import Duplicates from '../components/Duplicates'
import { getThemeMode, setThemeMode, type ThemeMode } from '../theme'
import { exportBackup, importBackup, requestPersistence } from '../data/db'

export default function Settings() {
  const [persisted, setPersisted] = useState<boolean | undefined>()
  const [usage, setUsage] = useState('')
  const [msg, setMsg] = useState('')
  const [theme, setTheme] = useState<ThemeMode>(getThemeMode())

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted)
    navigator.storage?.estimate?.().then((e) => {
      if (e.usage != null) setUsage(`${(e.usage / 1024 / 1024).toFixed(1)} MB`)
    })
  }, [])

  async function doExport() {
    const blob = await exportBackup()
    const name = `trvalky-zaloha-${new Date().toISOString().slice(0, 10)}.json`
    const file = new File([blob], name, { type: 'application/json' })
    // Na iPadu nabídne uložení do Souborů / iCloud Drive
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name })
        return
      } catch {
        /* uživatel zrušil → stáhnout */
      }
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function doImport(f?: File) {
    if (!f) return
    try {
      const n = await importBackup(f)
      setMsg(`Načteno ${n} záznamů.`)
    } catch (e) {
      setMsg(`Import se nepovedl: ${(e as Error).message}`)
    }
  }

  return (
    <div className="page">
      <header className="pagehead">
        <h1>Nastavení</h1>
      </header>

      <section>
        <h2>Vzhled</h2>
        <div className="seg">
          {(
            [
              ['auto', 'Automaticky'],
              ['light', 'Světlý'],
              ['dark', 'Tmavý'],
            ] as const
          ).map(([m, l]) => (
            <button
              key={m}
              className={theme === m ? 'on' : ''}
              onClick={() => {
                setThemeMode(m)
                setTheme(m)
              }}
            >
              {l}
            </button>
          ))}
        </div>
        <p className="hint">Automaticky = podle nastavení zařízení.</p>
      </section>

      <section>
        <h2>Automatické fotky</h2>
        <AutoPhotos />
      </section>

      <section>
        <h2>Duplicitní karty</h2>
        <Duplicates />
      </section>

      <section>
        <h2>Úložiště v zařízení</h2>
        <p>
          Trvalé úložiště:{' '}
          <strong>{persisted === undefined ? 'nezjištěno' : persisted ? 'povoleno' : 'nepovoleno'}</strong>
          {usage && ` · využito ${usage}`}
        </p>
        {!persisted && (
          <button className="btn" onClick={async () => setPersisted(await requestPersistence())}>
            Požádat o trvalé úložiště
          </button>
        )}
        <p className="hint">
          Na iPadu přidej aplikaci na plochu (Sdílet → Přidat na plochu). Safari pak data maže méně ochotně.
        </p>
      </section>

      <section>
        <h2>Záloha</h2>
        <div className="row">
          <button className="btn primary" onClick={doExport}>
            Exportovat zálohu
          </button>
          <label className="btn">
            Importovat zálohu
            <input type="file" accept="application/json,.json" hidden onChange={(e) => doImport(e.target.files?.[0])} />
          </label>
        </div>
        {msg && <p>{msg}</p>}
      </section>

      <section>
        <h2>Synchronizace</h2>
        <Account />
      </section>

      <section>
        <h2>Verze aplikace</h2>
        <p className="hint">
          Sestaveno {new Date(__BUILD_TIME__).toLocaleString('cs')}. Nová verze se stáhne sama při otevření aplikace.
        </p>
        <button className="btn" onClick={() => location.reload()}>
          Načíst znovu
        </button>
      </section>

      <section>
        <h2>Zdroje a licence</h2>
        <p className="hint">
          Názvy z Wikidata (CC0). Fotky z Wikimedia Commons a iNaturalist pod licencemi uvedenými u každé fotky.
          Údaje z Pladias citovat jako „Pladias – databáze české flóry a vegetace, www.pladias.cz“.
        </p>
      </section>
    </div>
  )
}
