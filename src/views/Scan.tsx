import { BookOpenText, Camera as CameraIcon, Images, PencilLine, RotateCw, ScanBarcode, ScanSearch, Search, TableProperties, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAction, useApp } from '../app.tsx'
import { Camera, type CameraHandle, type Trouble } from '../components/Camera.tsx'
import { Finder } from '../components/Finder.tsx'
import { FoodPicture } from '../components/Picture.tsx'
import { ProductForm } from '../components/ProductForm.tsx'
import { PageHeader, Panda, Sheet } from '../components/ui.tsx'
import { cache, type LabelScan, type MealScan, type MenuScan, type OffProduct, scanLabel, scanMeal, scanMenu } from '../lib/api.ts'
import { codeInPhoto } from '../lib/detector.ts'
import { itemFromProduct, itemsFromScan, newDraft, productFromOff, setDraft, takeAgain } from '../lib/draft.ts'
import { dec, NA } from '../lib/format.ts'
import { findByCode } from '../lib/lookup.ts'
import { dishesOf, setMenu } from '../lib/menu.ts'
import { defaultName, EMPTY, pickPer100 } from '../lib/nutrition.ts'
import { liveBlocked, onPhonePhoto, openGallery, openIfBlocked, openPhoneCamera, setLiveBlocked } from '../lib/phone.ts'
import { back, go, type Target, targetQuery } from '../lib/router.ts'
import { useScan } from '../lib/scan.ts'
import type { Item, ProductInput } from '../lib/types.ts'

/** Adresse für ein Foto, das nur im Arbeitsspeicher liegt. */
export function usePhotoUrl(photo: Blob | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!photo) return
    const next = URL.createObjectURL(photo)
    setUrl(next)
    return () => { URL.revokeObjectURL(next); setUrl(null) }
  }, [photo])
  return url
}

export type ScanMode = 'auto' | 'barcode' | 'tabelle' | 'karte'
export const scanMode = (art: string | null): ScanMode => (art === 'barcode' || art === 'tabelle' || art === 'karte' ? art : 'auto')
export const scanPath = (target: Target, mode: ScanMode) => `/scan${targetQuery(target, mode === 'auto' ? {} : { art: mode })}`
const MODES = [['auto', 'KI-Scan', ScanSearch], ['barcode', 'Barcode', ScanBarcode], ['tabelle', 'Tabelle', TableProperties], ['karte', 'Speisekarte', BookOpenText]] as const
const HINTS = { barcode: 'Barcode ins Viereck halten', tabelle: 'Tabelle in den Rahmen' }
const TROUBLE: Record<Trouble, string> = {
  blocked: 'Das Live-Bild ist hier gesperrt. Mit der Handykamera klappt es genauso.',
  busy: 'Die Kamera wird gerade von einer anderen App benutzt.',
  missing: 'Hier gibt es kein Live-Bild. Ein Foto klappt genauso.',
}

type Unknown = { code: string | null; product: OffProduct | null }

/** Eine Kamera mit vier Arten. KI-Scan: Der Auslöser wertet Essen oder Packung aus, große Barcodes liest sie nebenbei.
    Barcode: liest von allein, aber nur im Viereck. Tabelle: Der Auslöser liest die Nährwerttabelle im Rahmen.
    Speisekarte: Der Auslöser liest alle Gerichte ab. */
export function Scan({ target, mode }: { target: Target; mode: ScanMode }) {
  const { user } = useApp()
  const camera = useRef<CameraHandle>(null)
  const finder = useRef<HTMLDivElement>(null)
  const [noCamera, setNoCamera] = useState<Trouble | null>(() => (liveBlocked() ? 'blocked' : null))
  /** „Noch einmal versuchen“ hat auch nicht geholfen. */
  const [tried, setTried] = useState(false)
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [unknown, setUnknown] = useState<Unknown | null>(null)
  /** Gesetzt, sobald die Nährwerttabelle zu diesem unbekannten Barcode gesucht wird. */
  const [table, setTable] = useState<Unknown | null>(null)
  /** Sucht gerade einen Barcode im fertigen Foto. */
  const [reading, setReading] = useState(false)
  const [form, setForm] = useState<ProductInput | null>(null)
  const [told, setTold] = useState(() => cache.get(`${user}:told`) === true)
  const job = useRef<{ hint: string; view: ScanMode; from: Unknown | null }>({ hint: '', view: 'auto', from: null })
  const lookup = useAction()
  const url = usePhotoUrl(photo)

  const use = (items: Item[], extra?: { name: string; icon: MealScan['icon']; photo: Blob | null; fatQuestion: string | null }) => {
    const draft = newDraft(target, items, extra?.name, extra?.icon)
    setDraft(extra?.photo ? { ...draft, photo: extra.photo, fatQuestion: extra.fatQuestion } : draft)
    go('/mahlzeit', true)
  }
  const openForm = (from: Unknown | null, scan?: LabelScan) => {
    const { name, brand } = from?.product ?? { name: '', brand: null }
    setForm({
      ...EMPTY, ...(scan ? pickPer100(scan) : {}), barcode: from?.code ?? null, name: name || (scan?.name ?? ''), brand: brand || (scan?.brand ?? null),
      base_unit: scan?.base_unit ?? from?.product?.base_unit ?? 'g', serving: null, source: 'label', image_url: from?.product?.image ?? null,
    })
  }
  const { state, start, reset } = useScan<MealScan | LabelScan | MenuScan>(
    (image, signal) => (job.current.view === 'tabelle' ? scanLabel(image, signal) : job.current.view === 'karte' ? scanMenu(image, signal) : scanMeal(image, job.current.hint, signal)),
    (result) => {
      if ('is_menu' in result) {
        const dishes = dishesOf(result)
        if (dishes.length === 0) return setProblem('Hier habe ich keine Gerichte gefunden.')
        setMenu(dishes)
        return go(`/karte${targetQuery(target)}`, true)
      }
      const label = 'is_label' in result ? result : result.label
      if (label?.is_label) return openForm(job.current.from, label)
      if ('is_label' in result) return setProblem('Hier ist keine Nährwerttabelle zu sehen.')
      if (!result.is_food) return setProblem('Hier habe ich kein Essen erkannt.')
      const items = itemsFromScan(result)
      // Ein einzelnes Produkt heißt so, wie es in der Datenbank steht
      use(items, { name: items.length === 1 && items[0].source === 'product' ? defaultName(items) : result.meal_name, icon: result.icon, photo, fatQuestion: result.hidden_fat_question })
    },
  )
  const byCode = (code: string) => lookup.run(async () => {
    const found = await findByCode(code)
    if ('item' in found) return use([found.item])
    setPhoto(null)
    setUnknown(found)
  })
  const analyze = async (file: Blob, hint = '') => {
    setProblem(null)
    lookup.setError(null)
    setPhoto(file)
    job.current = { hint, view, from: table }
    // Ein Barcode im Bild ist genauer als jede Schätzung
    setReading(true)
    const code = view === 'tabelle' || view === 'karte' || hint ? null : await codeInPhoto(file, view === 'barcode')
    setReading(false)
    if (code) byCode(code)
    else if (view === 'barcode') setProblem('Auf dem Foto ist kein Barcode zu erkennen.')
    else start(file)
  }
  useEffect(() => {
    const timer = setTimeout(() => { const again = takeAgain(); if (again) analyze(again.photo, again.hint) })
    return () => clearTimeout(timer)
  }, [])

  /** Nach einem unbekannten Barcode geht es mit der Nährwerttabelle weiter. */
  const view = table ? 'tabelle' : mode
  const busy = reading || lookup.busy || state.step === 'working' || state.step === 'waiting'
  const error = lookup.error ?? (state.step === 'error' ? state.message : problem)
  const again = () => { reset(); setProblem(null); lookup.setError(null); setPhoto(null) }
  // Andere Art gewählt: Alte Meldungen und Fotos gehören nicht mehr dazu, die Kamera läuft weiter
  useEffect(() => { again(); setTable(null) }, [mode])
  /** Fotos aus Galerie und Handykamera. Solange die offen war, war das Live-Bild vielleicht belegt, jetzt ist es wieder frei. */
  const arrived = useRef(analyze)
  arrived.current = analyze
  useEffect(() => onPhonePhoto((file) => {
    setNoCamera((n) => (n === 'busy' ? null : n))
    if (file) arrived.current(file)
  }), [])
  const noLive = (trouble: Trouble) => { setNoCamera(trouble); setLiveBlocked(trouble !== 'busy') }

  if (form) return (
    <main className="page sub">
      <PageHeader title="Stimmt alles?" />
      <ProductForm initial={form} action="Übernehmen" onSubmit={(p) => use([itemFromProduct(p, true)])} />
    </main>
  )
  const p = unknown?.product
  const still = noCamera && !photo
  const idle = !busy && !error && !photo
  return (
    <main className={`scan${still ? ' no-camera' : ''}`}>
      <h1 className="visually-hidden">Essen scannen</h1>
      {!noCamera && !photo && <Camera ref={camera} area={finder} near={view === 'barcode'} paused={busy || unknown !== null || error !== null || view === 'tabelle' || view === 'karte'}
        onCode={byCode} onBlind={() => { if (view === 'barcode') setProblem('Barcodes lassen sich gerade nicht lesen. Tippe die Nummer bei „Suchen“ ein.') }} onError={noLive} />}
      {url && <img className="shot" src={url} alt="Dein Foto" />}
      {still && <div className="camera-off"><Panda /><p role="status">{tried && noCamera === 'blocked' ? 'Immer noch gesperrt. Erlaube die Kamera in den Einstellungen des Browsers oder nimm die Handykamera.' : TROUBLE[noCamera]}</p>
        {noCamera !== 'missing' && !(tried && noCamera === 'blocked') && <button type="button" className="link" onClick={() => { setTried(true); setLiveBlocked(false); setNoCamera(null) }}><RotateCw size={18} />Live-Bild noch einmal versuchen</button>}</div>}
      {busy && url && <i className="scan-light" aria-hidden="true" />}

      <button type="button" className="glass-button dark close" onClick={() => (table ? (setTable(null), again()) : back())} aria-label="Schließen"><X size={24} /></button>
      {idle && !noCamera && (view === 'auto' || view === 'karte') && <p key={view} className="scan-title fades">{view === 'karte' ? 'Eine Seite der Speisekarte' : 'Essen, Packung oder Barcode'}</p>}
      {!photo && !noCamera && (view === 'barcode' || view === 'tabelle') && <Finder ref={finder} kind={view} hit={busy || unknown !== null} hint={HINTS[view]} />}

      <div className="scan-foot">
        {busy ? <div className="scan-status" role="status">
          <Panda className="breathe" />
          <span>{reading && view === 'barcode' ? 'Barcode lesen …' : state.step === 'waiting' ? `Viel los, weiter in ${state.seconds} s` : lookup.busy ? 'Produkt suchen …' : view === 'karte' ? 'Ich lese die Karte …' : 'Ich schaue genau hin …'}</span>
          {!lookup.busy && <button type="button" onClick={again}>Abbrechen</button>}
        </div> : error ? <div className="scan-problem">
          <p role="alert">{error}</p>
          <button type="button" className="button" onClick={() => { again(); openIfBlocked() }}><CameraIcon size={20} />Noch einmal</button>
          {view === 'tabelle' ? <button type="button" className="button quiet" onClick={() => openForm(table)}><PencilLine size={20} />Eintippen</button>
            : <a className="button quiet" href={`#/suche${targetQuery(target)}`}><Search size={20} />Suchen</a>}
        </div> : <>
          {!told && view !== 'barcode' && <p className="scan-note"><span>Fotos gehen zur Auswertung an Groq und werden nicht gespeichert. Bitte ohne Personen.</span>
            <button type="button" onClick={() => { cache.set(`${user}:told`, true); setTold(true) }}>Okay</button></p>}
          {!table && <div className="scan-modes" role="group" aria-label="Was möchtest du scannen?">
            {MODES.map(([m, label, Icon]) => <button key={m} type="button" aria-pressed={m === mode} onClick={() => m !== mode && go(scanPath(target, m), true)}><Icon size={21} strokeWidth={2.2} />{label}</button>)}
          </div>}
          {noCamera ? <div className="scan-still">
            <button type="button" className="button" onClick={openPhoneCamera}><CameraIcon size={22} />{view === 'barcode' ? 'Barcode fotografieren' : view === 'tabelle' ? 'Tabelle fotografieren' : view === 'karte' ? 'Speisekarte fotografieren' : 'Foto machen'}</button>
            <button type="button" className="button quiet" aria-label="Aus der Galerie" onClick={openGallery}><Images size={20} />Galerie</button>
            {view === 'tabelle' ? <button type="button" className="button quiet" aria-label="Werte eintippen" onClick={() => openForm(table)}><PencilLine size={20} />Eintippen</button>
              : <a className="button quiet" href={`#/suche${targetQuery(target)}`}><Search size={20} />Suchen</a>}
          </div> : <div className="scan-keys">
            <button type="button" className="glass-button dark big" aria-label="Aus der Galerie" onClick={openGallery}><Images size={25} /><small>Galerie</small></button>
            {view === 'barcode' ? <span className="gap" />
              : <button type="button" className="shutter" aria-label="Fotografieren" onClick={() => camera.current?.shoot().then((b) => b && analyze(b))} />}
            {view === 'tabelle' ? <button type="button" className="glass-button dark big" aria-label="Werte eintippen" onClick={() => openForm(table)}><PencilLine size={25} /><small>Eintippen</small></button>
              : <a className="glass-button dark big" href={`#/suche${targetQuery(target)}`} aria-label="Suchen"><Search size={25} /><small>Suchen</small></a>}
          </div>}
        </>}
      </div>

      {unknown && <Sheet title={p ? p.name : 'Neues Produkt'} onClose={() => setUnknown(null)}>
        {p ? <>
          <div className="unknown"><FoodPicture name={p.name} src={p.image} size={96} />
            <ul className="value-list">
              {([['Kalorien', p.kcal, 'kcal'], ['Eiweiß', p.protein, 'g'], ['Kohlenhydrate', p.carbs, 'g'], ['Fett', p.fat, 'g']] as const).map(([n, v, u]) => (
                <li key={n}><span>{n}</span><b>{v === null ? NA : `${dec(v)} ${u}`}</b></li>
              ))}
            </ul>
          </div>
          <p>{p.prepared ? 'Die Werte gelten für die zubereitete Portion.' : 'Hier fehlen Werte.'}</p>
        </> : <p>Diesen Barcode kennt noch niemand. Ein Foto der Nährwerttabelle genügt.</p>}
        <button type="button" className="button" onClick={() => { setTable(unknown); setUnknown(null); openIfBlocked() }}><CameraIcon size={20} />Tabelle fotografieren</button>
        {p && p.kcal !== null ? <button type="button" className="button quiet" onClick={() => use([itemFromProduct(productFromOff(p), true)])}>So übernehmen</button>
          : <button type="button" className="button quiet" onClick={() => { openForm(unknown); setUnknown(null) }}><PencilLine size={20} />Eintippen</button>}
      </Sheet>}
    </main>
  )
}
