import { useState } from 'react'
import { PhotoButtons } from '../components/PhotoButtons.tsx'
import { ProductForm } from '../components/ProductForm.tsx'
import { Loading, PageHeader } from '../components/ui.tsx'
import { type LabelScan, scanLabel } from '../lib/api.ts'
import { normalizeBarcode } from '../lib/barcode.ts'
import { itemFromProduct, newDraft, setDraft } from '../lib/draft.ts'
import { EMPTY, pickPer100 } from '../lib/nutrition.ts'
import { go, type Target } from '../lib/router.ts'
import { useScan } from '../lib/scan.ts'
import type { ProductInput } from '../lib/types.ts'

export function Label({ target, params }: { target: Target; params: URLSearchParams }) {
  const base: ProductInput = {
    ...EMPTY, barcode: normalizeBarcode(params.get('code') ?? ''), name: params.get('name') ?? '', brand: params.get('marke'),
    base_unit: 'g', serving: null, source: 'label',
  }
  const [form, setForm] = useState<ProductInput | null>(null)
  const [noLabel, setNoLabel] = useState(false)
  const { state, start, reset } = useScan<LabelScan>(scanLabel, (scan) => {
    if (!scan.is_label) return setNoLabel(true)
    setForm({ ...base, ...pickPer100(scan), name: base.name || (scan.name ?? ''), brand: base.brand || scan.brand, base_unit: scan.base_unit })
  })

  if (form) return (
    <main className="page sub-page">
      <PageHeader title="Bitte prüfen" />
      <p className="muted">Vergleiche die Werte mit der Packung, bevor du sie übernimmst.</p>
      <ProductForm initial={form} action="Stimmt so" onSubmit={(p) => {
        setDraft(newDraft(target, [itemFromProduct(p, true)]))
        go('/mahlzeit', true)
      }} />
    </main>
  )
  const problem = state.step === 'error' ? state.message : noLabel ? 'Auf diesem Foto habe ich keine Nährwerttabelle gefunden.' : null
  return (
    <main className="page sub-page">
      <PageHeader title="Nährwerttabelle" />
      {state.step === 'working' || state.step === 'waiting' ? <>
        <Loading text={state.step === 'waiting' ? `Gerade viel los, neuer Versuch in ${state.seconds} s` : 'Ich lese die Tabelle …'} />
        <button type="button" className="button secondary" onClick={reset}>Abbrechen</button>
      </> : <>
        {problem && <div className="notice" role="alert"><span>{problem}</span></div>}
        <p>Fotografiere die Tabelle gerade von vorn, scharf und ohne Spiegelung. Die Spalte „je 100 g“ oder „je 100 ml“ muss gut lesbar sein.</p>
        <PhotoButtons label="Tabelle fotografieren" onPhoto={(f) => { setNoLabel(false); start(f) }} />
        <button type="button" className="button secondary" onClick={() => setForm(base)}>Werte selbst eintippen</button>
        <p className="muted small">Das Foto geht zur Auswertung an den Dienst Groq und wird nicht gespeichert.</p>
      </>}
    </main>
  )
}
