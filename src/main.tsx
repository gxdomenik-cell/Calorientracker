import type { Session } from '@supabase/supabase-js'
import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { AppContext, type AppState } from './app.tsx'
import { AddSheet } from './components/AddSheet.tsx'
import { BottomNav } from './components/BottomNav.tsx'
import { FoodPicker } from './components/FoodPicker.tsx'
import { Loading, Notice, PageHeader } from './components/ui.tsx'
import { cache, foodsLoaded, importFoods, isMember, loadSettings, messageOf, signOut, supabase } from './lib/api.ts'
import { today } from './lib/dates.ts'
import { newDraft, setDraft } from './lib/draft.ts'
import { go, type Target, targetOf, useRoute } from './lib/router.ts'
import type { Settings } from './lib/types.ts'
import { Barcode } from './views/Barcode.tsx'
import { Diary } from './views/Diary.tsx'
import { EditMeal, NewMeal } from './views/Editor.tsx'
import { Favorites } from './views/Favorites.tsx'
import { Goals } from './views/Goals.tsx'
import { History } from './views/History.tsx'
import { Home } from './views/Home.tsx'
import { Label } from './views/Label.tsx'
import { Login } from './views/Login.tsx'
import { Photo } from './views/Photo.tsx'
import { Profile } from './views/Profile.tsx'
import '@fontsource-variable/inter/wght.css'
import './styles.css'

const TABS = ['/heute', '/tagebuch', '/verlauf', '/profil']

/** Lädt beim allerersten Login einmal die Nährwerte in die Datenbank. */
function useFoods(user: string) {
  const [state, setState] = useState<'ok' | 'loading' | string>('ok')
  const start = useCallback(async () => {
    if (cache.get(`${user}:foods`)) return
    try {
      if (!(await foodsLoaded())) {
        setState('loading')
        await importFoods()
      }
      cache.set(`${user}:foods`, true)
      setState('ok')
    } catch (e) {
      setState((s) => (s === 'loading' ? `Die Lebensmittel konnten nicht geladen werden. ${messageOf(e)}` : s))
    }
  }, [user])
  useEffect(() => { start() }, [start])
  return { state, start }
}

function Screens({ user, initial }: { user: string; initial: Settings }) {
  const { path, params } = useRoute()
  const [settings, setSettings] = useState(initial)
  const [version, setVersion] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const [adding, setAdding] = useState<Target | null>(null)
  const [day, setDay] = useState(today)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const foods = useFoods(user)

  // Nach Mitternacht oder nach längerer Pause den Tag und die Daten auffrischen
  useEffect(() => {
    const wake = () => { if (document.visibilityState === 'visible') { setDay(today()); setVersion((v) => v + 1) } }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    return () => { document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake) }
  }, [])

  const app = useMemo<AppState>(() => ({
    user, settings, version,
    setSettings: (s) => { setSettings(s); cache.set(`${user}:settings`, s) },
    changed: () => setVersion((v) => v + 1),
    toast: (text) => { setMessage(text); clearTimeout(timer.current); timer.current = setTimeout(() => setMessage(null), 2600) },
  }), [user, settings, version])

  const target = targetOf(params)
  const screen = () => {
    if (path.startsWith('/eintrag/')) return <EditMeal key={path} id={path.slice(9)} />
    switch (path) {
      case '/tagebuch': return <Diary day={target.day ?? day} onAdd={setAdding} />
      case '/verlauf': return <History />
      case '/profil': return <Profile />
      case '/ziele': return <Goals />
      case '/foto': return <Photo target={target} />
      case '/barcode': return <Barcode target={target} />
      case '/etikett': return <Label target={target} params={params} />
      case '/favoriten': return <Favorites target={target} />
      case '/mahlzeit': return <NewMeal />
      case '/suche': return (
        <main className="page sub-page">
          <PageHeader title="Suchen" />
          <FoodPicker onPick={(item) => { setDraft(newDraft(target, [item])); go('/mahlzeit') }} />
        </main>
      )
      default: return <Home key={day} />
    }
  }
  const tab = TABS.includes(path) ? path : path === '/' ? '/heute' : null
  return (
    <AppContext value={app}>
      {foods.state !== 'ok' && <div className="banner">{foods.state === 'loading' ? <p role="status">Lebensmittel werden einmalig geladen …</p> : <Notice onRetry={foods.start}>{foods.state}</Notice>}</div>}
      {screen()}
      {tab && <BottomNav path={tab} onAdd={() => setAdding(path === '/tagebuch' && target.day ? { day: target.day } : {})} />}
      {adding && <AddSheet target={adding} onClose={() => setAdding(null)} />}
      <div className="toast-area" role="status" aria-live="polite">{message && <p className="toast">{message}</p>}</div>
    </AppContext>
  )
}

type Access = { state: 'loading' } | { state: 'ready'; settings: Settings } | { state: 'denied' } | { state: 'error'; message: string }

function SignedIn({ user }: { user: string }) {
  const [access, setAccess] = useState<Access>(() => {
    const settings = cache.get<Settings>(`${user}:settings`)
    return settings ? { state: 'ready', settings } : { state: 'loading' }
  })
  const check = useCallback(async () => {
    try {
      if (!(await isMember())) return setAccess({ state: 'denied' })
      const settings = await loadSettings()
      cache.set(`${user}:settings`, settings)
      setAccess({ state: 'ready', settings })
    } catch (e) {
      setAccess((a) => (a.state === 'ready' ? a : { state: 'error', message: messageOf(e) }))
    }
  }, [user])
  useEffect(() => { check() }, [check])

  if (access.state === 'ready') return <Screens key={JSON.stringify(access.settings)} user={user} initial={access.settings} />
  if (access.state === 'loading') return <main className="page"><Loading text="Einen Moment …" /></main>
  return (
    <main className="page sub-page">
      <h1 className="plain-title">{access.state === 'denied' ? 'Nicht freigeschaltet' : 'Keine Verbindung'}</h1>
      {access.state === 'denied' ? <p>Dieses Konto darf Panda Pax nicht nutzen. Wende dich an Sandra.</p> : <Notice onRetry={() => { setAccess({ state: 'loading' }); check() }}>{access.message}</Notice>}
      <button type="button" className="button secondary" onClick={() => signOut()}>Abmelden</button>
    </main>
  )
}

const updater = { apply: () => {}, listener: (_ready: boolean) => {} }
const update = registerSW({ onNeedRefresh: () => updater.listener(true) })
updater.apply = () => { update(true) }

function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [stale, setStale] = useState(false)
  useEffect(() => {
    updater.listener = setStale
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_OUT') { cache.clear(); setDraft(null) }
      setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return (
    <>
      {stale && <div className="banner"><div className="notice"><span>Es gibt eine neue Version.</span><button type="button" className="link" onClick={updater.apply}>Jetzt laden</button></div></div>}
      {session === undefined ? <main className="page" /> : session ? <SignedIn key={session.user.id} user={session.user.id} /> : <Login />}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
