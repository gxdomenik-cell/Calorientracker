import { ChevronRight } from 'lucide-react'
import { useEffect } from 'react'
import { Picture } from '../components/Picture.tsx'
import { paint, Scene } from '../components/Scene.tsx'
import { Shopfront } from '../components/Shopfront.tsx'
import { NEWS } from '../data/news.ts'
import { go } from '../lib/router.ts'
import { closeNews, type Phase, SHOWN } from '../lib/update.ts'

const JOINTS = 9

/** Große Seite bei jeder neuen Version: Ein Bambus wächst, während sie lädt, danach steht hier, was neu ist. */
export function Fresh({ phase }: { phase: Exclude<Phase, 'app'> }) {
  useEffect(() => { paint('scene'); window.scrollTo(0, 0) }, [])
  const open = (path: string) => { closeNews(); go(path) }
  const loading = phase === 'load'
  return (
    <main className={`page fresh ${phase}`}>
      <section className="scene"><h1>{loading ? 'Neue Version' : 'Neu für dich'}</h1>
        {loading && <div className="sprout" role="progressbar" aria-label="Neue Version wird geladen" style={{ '--step': `${SHOWN / (JOINTS + 1)}ms` } as React.CSSProperties}>
          {Array.from({ length: JOINTS }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}
        </div>}
        <Scene /></section>
      {!loading && <div className="stack">
        <button type="button" className="card news-big" onClick={() => open(NEWS.big.path)}>
          <Shopfront picture={NEWS.big.picture} size={62} stripes={7} />
          <span><strong>{NEWS.big.label}</strong><small>{NEWS.big.text}</small></span><ChevronRight size={24} strokeWidth={2.6} aria-hidden="true" />
        </button>
        <div className="news-tiles">
          {NEWS.tiles.map((t) => <button key={t.path} type="button" className="card" onClick={() => open(t.path)}><Picture name={t.picture} size={64} /><strong>{t.label}</strong></button>)}
        </div>
        <div className="action-bar"><button type="button" className="button" onClick={closeNews}>Los geht’s</button></div>
      </div>}
    </main>
  )
}
