import { ArrowRight, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Picture } from '../components/Picture.tsx'
import { ReportPage, ReportTop, Show } from '../components/Report.tsx'
import { paint, Scene } from '../components/Scene.tsx'
import { Shopfront } from '../components/Shopfront.tsx'
import { NEWS } from '../data/news.ts'
import { go } from '../lib/router.ts'
import { closeNews, keepPage, keptPage, type Phase, SHOWN } from '../lib/update.ts'

const JOINTS = 9
const PAGES = NEWS.chapters.length

/** Große Seite bei jeder neuen Version: Ein Bambus wächst, während sie lädt. */
function Load() {
  return (
    <main className="page fresh load">
      <section className="scene"><h1>Neue Version</h1>
        <div className="sprout" role="progressbar" aria-label="Neue Version wird geladen" style={{ '--step': `${SHOWN / (JOINTS + 1)}ms` } as React.CSSProperties}>
          {Array.from({ length: JOINTS }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}
        </div>
        <Scene /></section>
    </main>
  )
}

/** Der Bericht danach: Inhalt, dann Seite für Seite mit Schritten, am Ende alles zum Ausprobieren. Überspringen geht nicht, nach einem Neustart geht es auf derselben Seite weiter. */
function Report() {
  /** So weit ist schon alles gelesen. 0 ist der Inhalt, PAGES + 1 der Schluss. */
  const [far, setFar] = useState(() => keptPage(PAGES + 1))
  const [page, setPage] = useState(far)
  const title = useRef<HTMLHeadingElement>(null)
  const turned = useRef(false)
  const chapter = NEWS.chapters[page - 1]
  const turn = (to: number) => {
    turned.current = true
    if (to > far) { setFar(to); keepPage(to) }
    setPage(to)
  }
  useEffect(() => {
    window.scrollTo(0, 0)
    // Vorlesehilfen beginnen auf jeder Seite wieder oben
    if (turned.current) title.current?.focus({ preventScroll: true })
  }, [page])
  const open = (path: string) => { closeNews(); go(path) }
  const end = page > PAGES
  return (
    <main className={`page fresh news${page === 0 ? ' first' : ' chapter'}`}>
      <section className="scene">
        {page > 0 && <ReportTop page={Math.min(page, PAGES)} onBack={() => turn(page - 1)} />}
        <h1 ref={title} tabIndex={-1}>{page === 0 ? 'Das ist neu' : chapter ? chapter.title : 'Probier es aus'}</h1><Scene />
      </section>
      <div key={page} className="stack">
        {page === 0 && <>
          <section className="card report-start">
            <p>{PAGES} kurze Seiten zeigen dir Schritt für Schritt, wie alles geht. Lies sie einmal durch, dann geht es weiter.</p>
            <ol>{NEWS.chapters.map((c) => <li key={c.title}><Show name={c.show} />{c.title}</li>)}</ol>
          </section>
          <div className="action-bar"><button type="button" className="button" onClick={() => turn(1)}>Lesen<ArrowRight size={21} strokeWidth={2.4} /></button></div>
        </>}
        {chapter && <ReportPage chapter={chapter} known={page < far} last={page === PAGES} onNext={() => turn(page + 1)} />}
        {end && <>
          <button type="button" className="card news-big" onClick={() => open(NEWS.big.path)}>
            <Shopfront picture={NEWS.big.picture} size={62} stripes={7} />
            <span><strong>{NEWS.big.label}</strong><small>{NEWS.big.text}</small></span><ChevronRight size={24} strokeWidth={2.6} aria-hidden="true" />
          </button>
          <div className="news-tiles">
            {NEWS.tiles.map((t) => <button key={t.path} type="button" className="card" onClick={() => open(t.path)}><Picture name={t.picture} size={64} /><strong>{t.label}</strong></button>)}
          </div>
          <div className="action-bar"><button type="button" className="button" onClick={closeNews}>Los geht’s</button></div>
        </>}
      </div>
    </main>
  )
}

export function Fresh({ phase }: { phase: Exclude<Phase, 'app'> }) {
  useEffect(() => paint('scene'), [])
  return phase === 'load' ? <Load /> : <Report />
}
