import { Camera, Images } from 'lucide-react'
import { useRef } from 'react'

export function PhotoButtons({ label, onPhoto }: { label: string; onPhoto: (f: File) => void }) {
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const change = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) onPhoto(file)
  }
  return (
    <div className="stack">
      <button type="button" className="button" onClick={() => camera.current?.click()}><Camera size={21} />{label}</button>
      <button type="button" className="button secondary" onClick={() => gallery.current?.click()}><Images size={21} />Aus der Galerie wählen</button>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden data-testid="foto-kamera" onChange={change} />
      <input ref={gallery} type="file" accept="image/*" hidden data-testid="foto-galerie" onChange={change} />
    </div>
  )
}
