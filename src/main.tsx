import { StrictMode, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { AppContext, type AppState, useData } from './app.tsx'
import { BottomNav } from './components/BottomNav.tsx'
import { CardWin } from './components/CardWin.tsx'
import { Cheered } from './components/Cheer.tsx'
import { NoteSheet } from './components/NoteSheet.tsx'
import { paint } from './components/Scene.tsx'
import { Loading, Notice } from './components/ui.tsx'
import { cache, foodsLoaded, importFoods, isMember, loadSettings, loadSips, messageOf, signOut, storedUser, supabase, type Push } from './lib/api.ts'
import { today } from './lib/dates.ts'
import { setDraft, setRecipeDraft } from './lib/draft.ts'
import { setMenu } from './lib/menu.ts'
import { sortOf, type Win, winOf } from './lib/monsters.ts'
import { openForNext } from './lib/phone.ts'
import { pushOff, pushSync } from './lib/push.ts'
import { go, keepKeyboard, targetOf, targetQuery, trackSteps, useRoute } from './lib/router.ts'
import type { Settings } from './lib/types.ts'
import { closeNote, currentPhase, nextNote, onPhase } from './lib/update.ts'
import { watch } from './lib/worker.ts'
import { Bakery } from './views/Bakery.tsx'
import { Builder, clearBuilt } from './views/Builder.tsx'
import { Describe } from './views/Describe.tsx'
import { Drinks } from './views/Drinks.tsx'
import { EditMeal, NewMeal } from './views/Editor.tsx'
import { FavoriteEditor } from './views/FavoriteEditor.tsx'
import { Friends } from './views/Friends.tsx'
import { Fresh } from './views/Fresh.tsx'
import { Fridge } from './views/Fridge.tsx'
import { Goals } from './views/Goals.tsx'
import { History } from './views/History.tsx'
import { Login } from './views/Login.tsx'
import { MenuCard } from './views/MenuCard.tsx'
import { Moves } from './views/Moves.tsx'
import { PlacePage, Places } from './views/Places.tsx'
import { Profile } from './views/Profile.tsx'
import { Recipe } from './views/Recipe.tsx'
import { RecipeEditor } from './views/RecipeEditor.tsx'
import { Recipes } from './views/Recipes.tsx'
import { Scan, scanMode } from './views/Scan.tsx'
import { SearchFood } from './views/Search.tsx'
import { Setup } from './views/Setup.tsx'
import { Snacks } from './views/Snacks.tsx'
import { Today } from './views/Today.tsx'
import './lib/theme.ts'
import '@fontsource-variable/gabarito/wght.css'
import './styles.css'

const TABS = ['/heute', '/verlauf', '/bewegung', '/profil', '/kuehlschrank']
const PAGES = ['/ziele', '/start', '/scan', '/text', '/suche', '/mahlzeit', '/rezepte', '/baecker', '/imbiss', '/getraenke', '/baukasten', '/karte', '/freunde', '/lokale']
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

/** Menü unten. Der Kühlschrank gehört erst dazu, wenn ein Monster im Tagebuch steht. */
function Dock({ path, win, ...rest }: { path: string | null; win: { first: boolean; leaving: boolean } | null } & Omit<Parameters<typeof BottomNav>[0], 'path' | 'fridge'>) {
  const { data } = useData('sips', loadSips)
  // Bis die neuen Daten da sind, zählt die gerade gewonnene Karte schon mit
  const [seen, setSeen] = useState<{ data: unknown } | null>(null)
  useEffect(() => { if (win) setSeen({ data }) }, [win !== null])
  const owned = (data?.some((s) => sortOf(s)) ?? false) || (seen !== null && seen.data === data)
  // Beim ersten Mal wächst das Symbol erst, wenn die Karte losfliegt
  const fridge = win?.leaving ? (win.first ? 'new' : 'full') : owned && !win?.first && 'there'
  return path && <BottomNav path={path} fridge={fridge} {...rest} />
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
  const [note, setNote] = useState(nextNote)
  const [win, setWin] = useState<(Win & { leaving: boolean }) | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const foods = useFoods(user)

  useEffect(() => { pushSync(cache.get<Push>(`${user}:mitteilungen`) ?? null).catch(() => {}) }, [user])

  // Nach Mitternacht oder nach längerer Pause den Tag und die Daten auffrischen
  useEffect(() => {
    const wake = () => { if (document.visibilityState === 'visible') { setDay(today()); setVersion((v) => v + 1) } }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    // Kommt bei offener App eine Anfeuerung an, erscheint sie gleich
    const heard = (e: MessageEvent) => { if (e.data === 'anfeuern') wake() }
    navigator.serviceWorker?.addEventListener('message', heard)
    return () => { document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); navigator.serviceWorker?.removeEventListener('message', heard) }
  }, [])

  const app = useMemo<AppState>(() => ({
    user, settings, version,
    setSettings: (s) => { setSettings(s); cache.set(`${user}:settings`, s) },
    changed: () => setVersion((v) => v + 1),
    toast: (text) => { setMessage(text); clearTimeout(timer.current); timer.current = setTimeout(() => setMessage(null), 2600) },
    drunk: (fresh, old = []) => {
      const won = winOf(fresh, old, cache.get(`${user}:sips`) ?? [])
      if (won) setWin({ ...won, leaving: false })
      return won !== null
    },
  }), [user, settings, version])

  const target = targetOf(params)
  // Beim ersten Mal nach dem Ziel fragen. undefined heißt: noch nicht frisch vom Server geladen.
  const asking = settings.goal_type === null && !later && path === '/heute'
  const tab = asking || PAGES.includes(path) || /^\/(eintrag|rezept|liebling|lokal)\//.test(path) ? null : TABS.find((t) => t === path) ?? '/heute'
  useEffect(() => paint(path === '/scan' ? 'scan' : tab === '/heute' || tab === '/profil' ? 'scene' : 'ground'), [path, tab, version])

  const screen = () => {
    if (asking) return <Setup first onLater={() => { cache.set(`${user}:later`, true); setLater(true) }} />
    if (path.startsWith('/eintrag/')) return <EditMeal key={path} id={path.slice(9)} />
    if (path.startsWith('/liebling/')) return <FavoriteEditor key={path} id={path.slice(10)} place={params.get('lokal')} />
    const [, place, rename] = /^\/lokal\/([^/]+)(\/aendern)?$/.exec(path) ?? []
    if (place) return <PlacePage key={path} id={place} change={rename !== undefined} target={target} />
    const [, recipe, change] = /^\/rezept\/([^/]+)(\/aendern)?$/.exec(path) ?? []
    if (recipe) return recipe === 'neu' || change ? <RecipeEditor key={path} id={change && recipe} target={target} /> : <Recipe key={path} id={recipe} target={target} portion={params.get('portion')} />
    switch (path) {
      case '/verlauf': return <History />
      case '/profil': return <Profile />
      case '/kuehlschrank': return <Fridge />
      case '/freunde': return <Friends />
      case '/lokale': return <Places target={target} />
      case '/bewegung': return <Moves target={target} />
      case '/ziele': return <Goals />
      case '/start': return <Setup />
      case '/scan': return <Scan target={target} mode={scanMode(params.get('art'))} />
      case '/text': return <Describe key={params.get('art')} target={target} speak={params.get('art') === 'sprechen'} />
      case '/suche': return <SearchFood key={params.get('art')} target={target} own={params.get('art') === 'selbst'} />
      case '/mahlzeit': return <NewMeal />
      case '/baecker': return <Bakery target={target} />
      case '/imbiss': return <Snacks target={target} />
      case '/getraenke': return <Drinks target={target} />
      case '/baukasten': return <Builder target={target} start={params.get('art')} />
      case '/karte': return <MenuCard target={target} />
      case '/rezepte': return <Recipes target={target} />
      default: return <Today key={day} day={target.day ?? day} />
    }
  }
  return (
    <AppContext value={app}>
      {foods.state !== 'ok' && <div className="banner">{foods.state === 'loading' ? <p role="status">Lebensmittel werden einmalig geladen …</p> : <Notice onRetry={foods.start}>{foods.state}</Notice>}</div>}
      {screen()}
      <Dock path={tab} win={win} hint={hint && tab !== '/kuehlschrank' && tab !== '/bewegung'} onHint={(used) => { setHint(false); if (used) cache.set(`${user}:held`, true) }}
        onWay={(way) => {
          if (way.camera) openForNext()
          else if (way.path === '/text' && !way.art) keepKeyboard()
          go(`${way.path}${targetQuery(tab === '/heute' && target.day !== day ? { day: target.day } : {}, way.art ? { art: way.art } : {})}`)
        }} />
      {win && <CardWin win={win} onLeave={() => setWin((w) => w && { ...w, leaving: true })} onClose={() => setWin(null)} />}
      {tab && !win && note && <NoteSheet key={note.id} note={note} onClose={() => { closeNote(note); setNote(nextNote()) }} />}
      {(tab || path === '/freunde') && !win && !note && <Cheered />}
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
watch()

function App() {
  const [user, setUser] = useState(storedUser)
  const phase = useSyncExternalStore(onPhase, currentPhase)
  useEffect(() => { if (!user) paint('scene') }, [user])
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') { pushOff(false).catch(() => {}); cache.clear(); setDraft(null); setRecipeDraft(null); clearBuilt(); setMenu(null); setUser(null) }
      // Ohne Internet meldet Supabase keine Sitzung, obwohl man noch angemeldet ist
      else setUser(session?.user.id ?? storedUser())
    })
    return () => data.subscription.unsubscribe()
  }, [])
  if (phase !== 'app') return <Fresh phase={phase} />
  return user ? <SignedIn key={user} user={user} /> : <Login />
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
