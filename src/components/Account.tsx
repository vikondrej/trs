import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { getSyncState, onSyncState, signIn, signOut, signUp, supabase, syncNow, type SyncState } from '../data/sync'

export default function Account() {
  const [session, setSession] = useState<Session | null>(null)
  const [sync, setSync] = useState<SyncState>(getSyncState())
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    const off = onSyncState(setSync)
    return () => {
      data.subscription.unsubscribe()
      off()
    }
  }, [])

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setMsg('')
    try {
      await fn()
    } catch (e) {
      setMsg((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (session) {
    return (
      <>
        <p>
          Přihlášen jako <strong>{session.user.email}</strong>
        </p>
        <p>
          Stav:{' '}
          {sync.status === 'syncing' && 'synchronizuji…'}
          {sync.status === 'ok' && `synchronizováno ${new Date(sync.at).toLocaleTimeString('cs')}`}
          {sync.status === 'error' && <span className="err">chyba: {sync.message}</span>}
          {sync.status === 'off' && 'vypnuto'}
        </p>
        <div className="row">
          <button className="btn primary" disabled={sync.status === 'syncing'} onClick={() => syncNow()}>
            Synchronizovat teď
          </button>
          <button className="btn" onClick={() => run(signOut)}>
            Odhlásit
          </button>
        </div>
      </>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(() => signIn(email, password))
      }}
    >
      <p className="hint">
        Přihlas se stejným účtem na iPadu i na počítači a data se budou synchronizovat. Bez přihlášení zůstávají jen v
        tomto zařízení.
      </p>
      <div className="fields">
        <label className="field">
          <span>E-mail</span>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="field">
          <span>Heslo</span>
          <input
            type="password"
            autoComplete="current-password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
      </div>
      <div className="row">
        <button className="btn primary" disabled={busy}>
          Přihlásit
        </button>
        <button
          type="button"
          className="btn"
          disabled={busy || !email || password.length < 8}
          onClick={() =>
            run(async () => {
              const r = await signUp(email, password)
              setMsg(r === 'confirm-email' ? 'Účet vytvořen. Potvrď ho odkazem v e-mailu a pak se přihlas.' : '')
            })
          }
        >
          Vytvořit účet
        </button>
      </div>
      {msg && <p>{msg}</p>}
    </form>
  )
}
