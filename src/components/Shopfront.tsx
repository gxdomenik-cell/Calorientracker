import type { Place } from '../lib/types.ts'
import { toneOf } from '../lib/places.ts'
import { Picture } from './Picture.tsx'

/** Ladenfront: gestreifte Markise, darunter das Bild des Lokals. */
export function Shopfront({ picture, size, stripes, className = '' }: Pick<Place, 'picture'> & { size: number; stripes: number; className?: string }) {
  return (
    <span className={`shopfront ${toneOf(picture)} ${className}`} aria-hidden="true">
      <svg viewBox={`0 0 ${stripes * 10} 16`} preserveAspectRatio="none">
        {Array.from({ length: stripes }, (_, i) => <path key={i} d={`M${i * 10} 0h10v11a5 5 0 0 1-10 0z`} className={i % 2 ? 'pale' : undefined} />)}
      </svg>
      <Picture key={picture} name={picture} size={size} />
    </span>
  )
}
