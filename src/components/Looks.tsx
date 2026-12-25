import { useSyncExternalStore } from 'react'
import { onTheme, setTheme, theme, THEMES } from '../lib/theme.ts'
import { Picture } from './Picture.tsx'

/** Hell, dunkel oder wie das Handy, als kleine Himmel zum Antippen. */
export function Looks() {
  const now = useSyncExternalStore(onTheme, theme)
  return (
    <section className="card looks" role="group" aria-label="Aussehen">
      {THEMES.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={id === now} onClick={() => setTheme(id)}>
          <i className={id}>{id !== 'dark' && <Picture name="sun" size={30} />}{id !== 'light' && <Picture name="moon" size={28} />}</i>{name}
        </button>
      ))}
    </section>
  )
}
