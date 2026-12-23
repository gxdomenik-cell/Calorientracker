import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { AppContext, type AppState } from './app.tsx'
import { BottomNav } from './components/BottomNav.tsx'
import { paint } from './components/Scene.tsx'
import { Loading, Notice } from './components/ui.tsx'
import { cache, foodsLoaded, importFoods, isMember, loadSettings, messageOf, signOut, storedUser, supabase } from './lib/api.ts'
import { today } from './lib/dates.ts'
import { setDraft, setRecipeDraft } from './lib/draft.ts'
import { openIfBlocked, watchCamera } from './lib/phone.ts'
import { go, keepKeyboard, targetOf, targetQuery, trackSteps, useRoute } from './lib/router.ts'
import type { Settings } from './lib/types.ts'
import { Describe } from './views/Describe.tsx'
import { EditMeal, NewMeal } from './views/Editor.tsx'
import { Goals } from './views/Goals.tsx'
import { History } from './views/History.tsx'
import { Login } from './views/Login.tsx'
import { Profile } from './views/Profile.tsx'
import { Recipe } from './views/Recipe.tsx'
import { RecipeEditor } from './views/RecipeEditor.tsx'
import { Recipes } from './views/Recipes.tsx'
import { Scan, scanMode } from './views/Scan.tsx'
import { SearchFood } from './views/Search.tsx'
import { Setup } from './views/Setup.tsx'
import { Today } from './views/Today.tsx'
import '@fontsource-variable/gabarito/wght.css'
import './styles.css'

const TABS = ['/heute', '/verlauf', '/profil']
const PAGES = ['/ziele', '/start', '/scan', '/text', '/suche', '/mahlzeit', '/rezepte']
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
  const [later, setLater] = useState(() => cache.get(`${user}:later`) === true)
  const [day, setDay] = useState(today)
  /** Verrät einmal, dass der Kamera-Knopf mehr kann, bis jemand ihn gehalten hat. */
  const [hint, setHint] = useState(() => cache.get(`${user}:held`) !== true)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const foods = useFoods(user)
  useEffect(watchCamera, [])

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
  // Beim ersten Mal nach dem Ziel fragen. undefined heißt: noch nicht frisch vom Server geladen.
  const asking = settings.goal_type === null && !later && path === '/heute'
  const tab = asking || PAGES.includes(path) || /^\/(eintrag|rezept)\//.test(path) ? null : TABS.find((t) => t === path) ?? '/heute'
  useEffect(() => paint(path === '/scan' ? 'scan' : tab && tab !== '/verlauf' ? 'scene' : 'ground'), [path, tab, version])

  const screen = () => {
    if (asking) return <Setup first onLater={() => { cache.set(`${user}:later`, true); setLater(true) }} />
    if (path.startsWith('/eintrag/')) return <EditMeal key={path} id={path.slice(9)} />
    const [, recipe, change] = /^\/rezept\/([^/]+)(\/aendern)?$/.exec(path) ?? []
    if (recipe) return recipe === 'neu' || change ? <RecipeEditor key={path} id={change && recipe} target={target} /> : <Recipe key={path} id={recipe} target={target} portion={params.get('portion')} />
    switch (path) {
      case '/verlauf': return <History />
      case '/profil': return <Profile />
      case '/ziele': return <Goals />
      case '/start': return <Setup />
      case '/scan': return <Scan target={target} mode={scanMode(params.get('art'))} />
      case '/text': return <Describe target={target} />
      case '/suche': return <SearchFood target={target} />
      case '/mahlzeit': return <NewMeal />
      case '/rezepte': return <Recipes target={target} />
      default: return <Today key={day} day={target.day ?? day} />
    }
  }
  return (
    <AppContext value={app}>
      {foods.state !== 'ok' && <div className="banner">{foods.state === 'loading' ? <p role="status">Lebensmittel werden einmalig geladen …</p> : <Notice onRetry={foods.start}>{foods.state}</Notice>}</div>}
      {screen()}
      {tab && <BottomNav path={tab} hint={hint} onHint={(used) => { setHint(false); if (used) cache.set(`${user}:held`, true) }}
        onWay={(way) => {
          if (way === 'text') keepKeyboard()
          else openIfBlocked()
          go(`/${way === 'text' ? 'text' : 'scan'}${targetQuery(tab === '/heute' && target.day !== day ? { day: target.day } : {}, way === 'barcode' || way === 'tabelle' ? { art: way } : {})}`)
        }} />}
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
  if (access.state === 'loading') return <main className="page sub"><Loading text="Einen Moment …" /></main>
  return (
    <main className="page sub denied">
      <h1>{access.state === 'denied' ? 'Nicht freigeschaltet' : 'Keine Verbindung'}</h1>
      {access.state === 'denied' ? <p>Dieses Konto darf Panda Pax nicht nutzen. Wende dich an Sandra.</p> : <Notice onRetry={() => { setAccess({ state: 'loading' }); check() }}>{access.message}</Notice>}
      <button type="button" className="button quiet" onClick={() => signOut()}>Abmelden</button>
    </main>
  )
}

trackSteps()
const updater = { apply: () => {}, listener: (_ready: boolean) => {} }
const update = registerSW({ onNeedRefresh: () => updater.listener(true) })
updater.apply = () => { update(true) }

function App() {
  const [user, setUser] = useState(storedUser)
  const [stale, setStale] = useState(false)
  useEffect(() => { if (!user) paint('scene') }, [user])
  useEffect(() => {
    updater.listener = setStale
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') { cache.clear(); setDraft(null); setRecipeDraft(null); setUser(null) }
      // Ohne Internet meldet Supabase keine Sitzung, obwohl man noch angemeldet ist
      else setUser(session?.user.id ?? storedUser())
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return (
    <>
      {stale && <div className="banner"><div className="notice"><span>Es gibt eine neue Version.</span><button type="button" className="link" onClick={updater.apply}>Jetzt laden</button></div></div>}
      {user ? <SignedIn key={user} user={user} /> : <Login />}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
