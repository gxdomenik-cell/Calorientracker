import { Camera, Flashlight, ScanBarcode, type LucideIcon } from 'lucide-react'
import { FIX } from '../data/news.ts'
import { Sheet } from './ui.tsx'

const ICONS: Record<string, LucideIcon> = { light: Flashlight, camera: Camera, barcode: ScanBarcode }

/** Kleine Nachricht, was behoben ist. */
export function Fixed({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title={FIX.title} onClose={onClose}>
      <ul className="fixed-list">
        {FIX.points.map(({ show, text }) => {
          const Icon = ICONS[show]
          return <li key={show}><i aria-hidden="true"><Icon size={22} /></i>{text}</li>
        })}
      </ul>
      <button type="button" className="button" onClick={onClose}>Okay</button>
    </Sheet>
  )
}
