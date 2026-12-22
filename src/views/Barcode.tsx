import { useState } from 'react'
import { useAction, useApp } from '../app.tsx'
import { Scanner } from '../components/Scanner.tsx'
import { Notice, PageHeader } from '../components/ui.tsx'
import { findProduct, lookupBarcode, type OffProduct } from '../lib/api.ts'
import { normalizeBarcode } from '../lib/barcode.ts'
import { itemFromProduct, newDraft, productFromOff, setDraft } from '../lib/draft.ts'
import { dec, NA } from '../lib/format.ts'
import { go, type Target, targetQuery } from '../lib/router.ts'
import type { Product, ProductInput } from '../lib/types.ts'

type Found = { code: string; product: OffProduct | null }

export function Barcode({ target }: { target: Target }) {
  const { toast } = useApp()
  const [typed, setTyped] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [found, setFound] = useState<Found | null>(null)
  const { busy, error, setError, run } = useAction()

  const use = (p: ProductInput | Product, save: boolean) => {
    setDraft(newDraft(target, [itemFromProduct(p, save)]))
    go('/mahlzeit', true)
  }
  const lookup = (code: string) => run(async () => {
    setFound(null)
    setTyped(code)
    const own = await findProduct(code)
    if (own) return use(own, false)
    const result = await lookupBarcode(code)
    if (!result.found) return setFound({ code, product: null })
    const p = result.product
    const complete = [p.kcal, p.protein, p.carbs, p.fat].every((v) => v !== null)
    if (!complete || p.prepared) return setFound({ code, product: p })
    use(productFromOff(p), true)
    toast('Produkt gefunden')
  })
  const label = (f: Found) => {
    const q = new URLSearchParams(targetQuery(target))
    q.set('code', f.code)
    if (f.product) q.set('name', f.product.name)
    if (f.product?.brand) q.set('marke', f.product.brand)
    go(`/etikett?${q}`)
  }

  const p = found?.product
  return (
    <main className="page sub-page">
      <PageHeader title="Barcode" />
      {found ? (
        <section className="card form">
          {p ? <>
            <h2>{p.name}</h2>
            {p.brand && <p className="muted">{p.brand}</p>}
            <p>{p.prepared ? 'Diese Werte gelten für das zubereitete Produkt.' : 'Bei diesem Produkt fehlen Nährwerte.'} Je 100 {p.base_unit}:</p>
            <ul className="value-list">
              {([['Kalorien', p.kcal, 'kcal'], ['Eiweiß', p.protein, 'g'], ['Kohlenhydrate', p.carbs, 'g'], ['Fett', p.fat, 'g']] as const).map(([n, v, u]) => (
                <li key={n}><span>{n}</span><b>{v === null ? NA : `${dec(v)} ${u}`}</b></li>
              ))}
            </ul>
          </> : <>
            <h2>Produkt nicht bekannt</h2>
            <p>Zu {found.code} gibt es noch keine Angaben. Fotografiere die Nährwerttabelle, danach kennt die App das Produkt.</p>
          </>}
          <button type="button" className="button" onClick={() => label(found)}>Nährwerttabelle fotografieren</button>
          {p && p.kcal !== null && <button type="button" className="button secondary" onClick={() => use(productFromOff(p), true)}>Trotzdem übernehmen</button>}
          <button type="button" className="button secondary" onClick={() => { setFound(null); setTyped('') }}>Anderen Barcode scannen</button>
        </section>
      ) : busy ? <p className="empty" role="status">Ich suche das Produkt …</p> : <>
        {error ? <Notice onRetry={() => lookup(typed)}>{error}</Notice> : <Scanner onCode={lookup} />}
        <form className="card form" onSubmit={(e) => {
          e.preventDefault()
          const code = normalizeBarcode(typed)
          setInvalid(!code)
          if (code) lookup(code)
        }}>
          <label className="field"><span>Nummer von Hand eingeben</span>
            <input inputMode="numeric" autoComplete="off" value={typed} maxLength={18} placeholder="z. B. 4012345678901" onChange={(e) => { setTyped(e.target.value); setInvalid(false); setError(null) }} />
          </label>
          {invalid && <p className="error" role="alert">Diese Nummer stimmt nicht. Bitte prüfe alle Ziffern.</p>}
          <button type="submit" className="button secondary" disabled={!typed.trim()}>Suchen</button>
        </form>
      </>}
    </main>
  )
}
