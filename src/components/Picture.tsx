import { useState } from 'react'
import { foodPicture, picture } from '../lib/pictures.ts'
import type { Icon } from '../lib/types.ts'

/** Zeigt das Packungsbild, sonst das passende gezeichnete Essen. */
export function FoodPicture({ name, icon, src, size = 52 }: { name: string; icon?: Icon; src?: string | null; size?: number }) {
  const [broken, setBroken] = useState<string | null>(null)
  const style = { width: size, height: size }
  if (src && broken !== src) return <img className="pack" src={src} alt="" style={style} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(src)} />
  return <img className="food" src={foodPicture(name, icon)} alt="" style={style} draggable={false} />
}
export const Picture = ({ name, size = 52, className = '' }: { name: string; size?: number; className?: string }) =>
  <img className={`food ${className}`} src={picture(name)} alt="" style={{ width: size, height: size }} draggable={false} />
