import {
  Beef, Carrot, Cherry, CookingPot, Croissant, CupSoda, EggFried, Fish, Hamburger, IceCreamCone, type LucideIcon, Milk, Nut, Salad, Soup, Utensils,
} from 'lucide-react'
import type { Icon } from '../lib/types.ts'

/** Schlichte Schale, gibt es im Symbolsatz nicht. */
function Bowl({ size, strokeWidth }: { size: number; strokeWidth: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 12h19a9.5 8.5 0 0 1-6.3 7.9V21H8.8v-1.1A9.5 8.5 0 0 1 2.5 12Z" />
      <path d="M4.7 12a3.6 3.6 0 0 1 4.7-4.7 4.2 4.2 0 0 1 7.4.7A3.2 3.2 0 0 1 19.6 12M9.5 12a3 3 0 0 1 5.6 0" />
    </svg>
  )
}

const SYMBOLS: Record<Exclude<Icon, 'bowl'>, LucideIcon> = {
  bread: Croissant, fruit: Cherry, vegetable: Carrot, meat: Beef, fish: Fish, egg: EggFried, dairy: Milk, pasta_rice: CookingPot,
  soup: Soup, salad: Salad, fastfood: Hamburger, sweet: IceCreamCone, nuts: Nut, drink: CupSoda, other: Utensils,
}
export const ICON_NAMES: Record<Icon, string> = {
  bowl: 'Schale', bread: 'Brot', fruit: 'Obst', vegetable: 'Gemüse', meat: 'Fleisch', fish: 'Fisch', egg: 'Ei', dairy: 'Milch',
  pasta_rice: 'Nudeln, Reis', soup: 'Suppe', salad: 'Salat', fastfood: 'Fast Food', sweet: 'Süßes', nuts: 'Nüsse', drink: 'Getränk', other: 'Sonstiges',
}

export function FoodIcon({ icon, size = 40 }: { icon: Icon; size?: number }) {
  const strokeWidth = size > 32 ? 1.25 : 1.75
  if (icon === 'bowl') return <Bowl size={size} strokeWidth={strokeWidth} />
  const Symbol = SYMBOLS[icon] ?? Utensils
  return <Symbol size={size} strokeWidth={strokeWidth} aria-hidden="true" />
}

export function Tile({ icon, size, className = '' }: { icon: Icon; size?: number; className?: string }) {
  return <span className={`tile ${className}`}><FoodIcon icon={icon} size={size} /></span>
}
