import { useEffect, useState } from 'react'
import { PhotoButtons } from '../components/PhotoButtons.tsx'
import { Field, Loading, PageHeader } from '../components/ui.tsx'
import { type MealScan, scanMeal } from '../lib/api.ts'
import { newDraft, setDraft, takePhoto } from '../lib/draft.ts'
import { EMPTY, uid } from '../lib/nutrition.ts'
import { go, type Target, targetQuery } from '../lib/router.ts'
import { useScan } from '../lib/scan.ts'
import type { Item } from '../lib/types.ts'

export const itemsFromScan = (scan: MealScan): Item[] => scan.items.map((i) => ({
  key: uid(), name: i.food_name ?? i.name, amount: Math.round(i.grams), unit: 'g',
  per100: i.per100 ?? EMPTY, source: i.source, source_ref: i.source_ref, range: [i.grams_min, i.grams_max],
}))

export function Photo({ target }: { target: Target }) {
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [hint, setHint] = useState('')
  const [noFood, setNoFood] = useState(false)
  // Das Foto liegt nur im Arbeitsspeicher und wird beim Verlassen freigegeben
  useEffect(() => { const waiting = takePhoto(); if (waiting) setPhoto(waiting) }, [])
  useEffect(() => {
    if (!photo) return
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => { URL.revokeObjectURL(url); setPreview(null) }
  }, [photo])

  const { state, start, reset } = useScan<MealScan>((image, signal) => scanMeal(image, hint.trim(), signal), (scan) => {
    if (!scan.is_food) return setNoFood(true)
    setDraft({ ...newDraft(target, itemsFromScan(scan), scan.meal_name, scan.icon), photo: true, fatQuestion: scan.hidden_fat_question })
    setPhoto(null)
    go('/mahlzeit', true)
  })
  const choose = (file: Blob) => { reset(); setNoFood(false); setPhoto(file) }

  if (state.step === 'working' || state.step === 'waiting') {
    return (
      <main className="page sub-page">
        <PageHeader title="Foto" />
        <Loading text={state.step === 'waiting' ? `Gerade viel los, neuer Versuch in ${state.seconds} s` : 'Ich schaue mir dein Essen an …'} />
        <button type="button" className="button secondary" onClick={reset}>Abbrechen</button>
      </main>
    )
  }
  const problem = state.step === 'error' ? state.message : noFood ? 'Auf diesem Foto habe ich kein Essen erkannt.' : null
  return (
    <main className="page sub-page">
      <PageHeader title="Foto" />
      {problem && <div className="notice" role="alert"><span>{problem}</span><a className="link" href={`#/suche${targetQuery(target)}`}>Lieber suchen</a></div>}
      {photo && preview ? <>
        <img className="photo-preview" src={preview} alt="Dein Foto" />
        <Field label="Hinweis (freiwillig)" hint="Hilft bei der Menge. Bitte keine persönlichen Angaben.">
          <input value={hint} maxLength={300} placeholder="z. B. 200 g Reis, 1 EL Öl" onChange={(e) => setHint(e.target.value)} />
        </Field>
        <button type="button" className="button" onClick={() => { setNoFood(false); start(photo) }}>{problem ? 'Noch einmal auswerten' : 'Auswerten'}</button>
        <details className="more" open={problem !== null}><summary>Anderes Foto</summary><PhotoButtons label="Neu fotografieren" onPhoto={choose} /></details>
      </> : <>
        <p className="muted">Am besten schräg von oben, mit Besteck daneben als Größenvergleich.</p>
        <PhotoButtons label="Essen fotografieren" onPhoto={choose} />
      </>}
      <p className="muted small">Das Foto geht zur Auswertung an den Dienst Groq und wird nicht gespeichert. Bitte keine Personen oder Dokumente fotografieren.</p>
    </main>
  )
}
