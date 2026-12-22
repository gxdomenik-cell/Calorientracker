import { Camera, ChevronRight, Heart, Images, type LucideIcon, ScanBarcode, Search } from 'lucide-react'
import { useRef } from 'react'
import { setPhoto } from '../lib/draft.ts'
import { go, type Target, targetQuery } from '../lib/router.ts'
import { MEAL_NAMES, type Meal } from '../lib/types.ts'
import { Sheet } from './ui.tsx'

export function AddSheet({ target, onClose }: { target: Target; onClose: () => void }) {
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const query = targetQuery(target)
  const open = (path: string) => { onClose(); go(path + query) }
  const picked = (file: File | undefined) => {
    if (!file) return
    setPhoto(file)
    open('/foto')
  }
  const row = (Icon: LucideIcon, label: string, action: () => void) => (
    <li><button type="button" className="option" onClick={action}><Icon size={26} strokeWidth={1.8} /><span>{label}</span><ChevronRight size={20} /></button></li>
  )
  return (
    <Sheet title={target.meal ? `${MEAL_NAMES[target.meal as Meal]} hinzufügen` : 'Hinzufügen'} onClose={onClose}>
      <ul className="options">
        {row(Camera, 'Essen fotografieren', () => camera.current?.click())}
        {row(Images, 'Foto aus der Galerie', () => gallery.current?.click())}
        {row(ScanBarcode, 'Barcode scannen', () => open('/barcode'))}
        {row(Search, 'Suchen', () => open('/suche'))}
        {row(Heart, 'Favoriten', () => open('/favoriten'))}
      </ul>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden data-testid="kamera" onChange={(e) => picked(e.target.files?.[0])} />
      <input ref={gallery} type="file" accept="image/*" hidden data-testid="galerie" onChange={(e) => picked(e.target.files?.[0])} />
    </Sheet>
  )
}
