import { Bell, Camera, Flashlight, Megaphone, ScanBarcode, UsersRound, type LucideIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { Note } from '../data/news.ts'
import { pushSupport } from '../lib/push.ts'
import { usePush } from './push.tsx'
import { Sheet } from './ui.tsx'

const ICONS: Record<string, LucideIcon> = { light: Flashlight, camera: Camera, barcode: ScanBarcode, friends: UsersRound, cheer: Megaphone, bell: Bell }

/** Kleine Nachricht, was behoben oder dazugekommen ist. */
export function NoteSheet({ note, onClose }: { note: Note; onClose: () => void }) {
  const { push, busy, error, set, help } = usePush()
  const ask = note.push && !push.cheers && pushSupport() !== 'missing'
  // Gerade eingeschaltet: fertig
  const asked = useRef(false)
  useEffect(() => { if (asked.current && push.cheers) onClose() }, [push.cheers])
  return (
    <Sheet title={note.title} onClose={onClose}>
      <ul className="fixed-list">
        {note.points.map(({ show, text }) => {
          const Icon = ICONS[show]
          return <li key={show}><i aria-hidden="true"><Icon size={22} /></i>{text}</li>
        })}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
      {ask && <button type="button" className="button" disabled={busy} onClick={() => { asked.current = true; set({ cheers: true }, 'Nachrichten sind an') }}><Bell size={22} />Nachrichten erlauben</button>}
      <button type="button" className={ask ? 'button quiet' : 'button'} onClick={onClose}>{ask ? 'Später' : 'Okay'}</button>
      {help}
    </Sheet>
  )
}
