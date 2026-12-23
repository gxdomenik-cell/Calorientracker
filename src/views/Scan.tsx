import { Camera as CameraIcon, Images, PencilLine, Search, X } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useAction, useApp } from '../app.tsx'
import { Camera, type CameraHandle } from '../components/Camera.tsx'
import { FoodPicture } from '../components/Picture.tsx'
import { ProductForm } from '../components/ProductForm.tsx'
import { PageHeader, Panda, Sheet } from '../components/ui.tsx'
import { cache, type LabelScan, type MealScan, type OffProduct, scanLabel, scanMeal } from '../lib/api.ts'
import { codeInPhoto } from '../lib/detector.ts'
import { itemFromProduct, itemsFromScan, newDraft, productFromOff, setDraft, takeAgain } from '../lib/draft.ts'
import { dec, NA } from '../lib/format.ts'
import { findByCode } from '../lib/lookup.ts'
import { defaultName, EMPTY, pickPer100 } from '../lib/nutrition.ts'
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

function FileButton({ label, className, capture, children, onPhoto }: { label: string; className: string; capture?: boolean; children: ReactNode; onPhoto: (file: File) => void }) {
  return (
    <label className={className}>
      {children}
      <input type="file" accept="image/*" capture={capture ? 'environment' : undefined} className="visually-hidden" aria-label={label}
        onChange={(e) => { const [file] = e.target.files ?? []; e.target.value = ''; if (file) onPhoto(file) }} />
    </label>
  )
}

type Unknown = { code: string | null; product: OffProduct | null }

/** Eine Ansicht für alles: Strichcodes liest die Kamera von allein, der Auslöser wertet Essen, Packung oder Nährwerttabelle aus. */
export function Scan({ target }: { target: Target }) {
  const { user } = useApp()
  const camera = useRef<CameraHandle>(null)
  const [noCamera, setNoCamera] = useState<'blocked' | 'missing' | null>(null)
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [unknown, setUnknown] = useState<Unknown | null>(null)
  /** Gesetzt, sobald die Nährwerttabelle zu diesem Produkt gesucht wird. */
  const [table, setTable] = useState<Unknown | null>(null)
  const [form, setForm] = useState<ProductInput | null>(null)
  const [told, setTold] = useState(() => cache.get(`${user}:told`) === true)
  const job = useRef<{ hint: string; table: Unknown | null }>({ hint: '', table: null })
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
  const { state, start, reset } = useScan<MealScan | LabelScan>(
    (image, signal) => (job.current.table ? scanLabel(image, signal) : scanMeal(image, job.current.hint, signal)),
    (result) => {
      const label = 'is_label' in result ? result : result.label
      if (label?.is_label) return openForm(job.current.table, label)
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
    job.current = { hint, table }
    // Ein Strichcode im Bild ist genauer als jede Schätzung
    const code = table || hint ? null : await codeInPhoto(file)
    if (code) byCode(code)
    else start(file)
  }
  useEffect(() => {
    const timer = setTimeout(() => { const again = takeAgain(); if (again) analyze(again.photo, again.hint) })
    return () => clearTimeout(timer)
  }, [])

  const busy = lookup.busy || state.step === 'working' || state.step === 'waiting'
  const error = lookup.error ?? (state.step === 'error' ? state.message : problem)
  const again = () => { reset(); setProblem(null); lookup.setError(null); setPhoto(null) }

  if (form) return (
    <main className="page sub">
      <PageHeader title="Stimmt alles?" />
      <ProductForm initial={form} action="Übernehmen" onSubmit={(p) => use([itemFromProduct(p, true)])} />
    </main>
  )
  const p = unknown?.product
  return (
    <main className={`scan${noCamera && !photo ? ' no-camera' : ''}`}>
      <h1 className="visually-hidden">Essen scannen</h1>
      {!noCamera && !photo && <Camera ref={camera} paused={busy || unknown !== null || error !== null} onCode={byCode} onError={(blocked) => setNoCamera(blocked ? 'blocked' : 'missing')} />}
      {url && <img className="shot" src={url} alt="Dein Foto" />}
      {noCamera && !photo && <div className="camera-off"><Panda /><p>{noCamera === 'blocked' ? 'Die Kamera ist für diese Seite gesperrt.' : 'Hier gibt es keine Kamera.'}</p></div>}
      {busy && url && <i className="scan-light" aria-hidden="true" />}

      <button type="button" className="glass-button dark close" onClick={() => (table ? (setTable(null), again()) : back())} aria-label="Schließen"><X size={24} /></button>
      {!busy && !error && !photo && <p className={`scan-title${table ? '' : ' fades'}`}>{table ? 'Nährwerttabelle' : 'Essen, Packung oder Strichcode'}</p>}

      <div className="scan-foot">
        {busy ? <div className="scan-status" role="status">
          <Panda className="breathe" />
          <span>{state.step === 'waiting' ? `Viel los, weiter in ${state.seconds} s` : lookup.busy ? 'Produkt suchen …' : 'Ich schaue genau hin …'}</span>
          {!lookup.busy && <button type="button" onClick={again}>Abbrechen</button>}
        </div> : error ? <div className="scan-problem">
          <p role="alert">{error}</p>
          <button type="button" className="button" onClick={again}><CameraIcon size={20} />Noch einmal</button>
          {table ? <button type="button" className="button quiet" onClick={() => openForm(table)}><PencilLine size={20} />Eintippen</button>
            : <a className="button quiet" href={`#/suche${targetQuery(target)}`}><Search size={20} />Suchen</a>}
        </div> : <>
          {!told && <p className="scan-note"><span>Fotos gehen zur Auswertung an Groq und werden nicht gespeichert. Bitte ohne Personen.</span>
            <button type="button" onClick={() => { cache.set(`${user}:told`, true); setTold(true) }}>Okay</button></p>}
          <div className="scan-keys">
            <FileButton label="Aus der Galerie" className="glass-button dark big" onPhoto={(f) => analyze(f)}><Images size={25} /><small>Galerie</small></FileButton>
            {noCamera ? <FileButton label="Fotografieren" className="shutter" capture onPhoto={(f) => analyze(f)}><CameraIcon size={30} /></FileButton>
              : <button type="button" className="shutter" aria-label="Fotografieren" onClick={() => camera.current?.shoot().then((b) => b && analyze(b))} />}
            {table ? <button type="button" className="glass-button dark big" aria-label="Werte eintippen" onClick={() => openForm(table)}><PencilLine size={25} /><small>Eintippen</small></button>
              : <a className="glass-button dark big" href={`#/suche${targetQuery(target)}`} aria-label="Suchen"><Search size={25} /><small>Suchen</small></a>}
          </div>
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
        </> : <p>Diesen Strichcode kennt noch niemand. Ein Foto der Nährwerttabelle genügt.</p>}
        <button type="button" className="button" onClick={() => { setTable(unknown); setUnknown(null) }}><CameraIcon size={20} />Tabelle fotografieren</button>
        {p && p.kcal !== null ? <button type="button" className="button quiet" onClick={() => use([itemFromProduct(productFromOff(p), true)])}>So übernehmen</button>
          : <button type="button" className="button quiet" onClick={() => { openForm(unknown); setUnknown(null) }}><PencilLine size={20} />Eintippen</button>}
      </Sheet>}
    </main>
  )
}
