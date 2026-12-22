import { BookOpen, Camera, ChartNoAxesColumnIncreasing } from 'lucide-react'
import type { ReactNode } from 'react'

const Symbol = ({ children }: { children: ReactNode }) => (
  <svg width={25} height={25} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
const items = [
  { path: '/heute', label: 'Start', icon: <Symbol><path d="M3 10.7a2 2 0 0 1 .7-1.5l7-6a2 2 0 0 1 2.6 0l7 6a2 2 0 0 1 .7 1.5V19a2 2 0 0 1-2 2h-4v-5.3a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1V21H5a2 2 0 0 1-2-2Z" /></Symbol> },
  { path: '/tagebuch', label: 'Tagebuch', icon: <BookOpen size={25} strokeWidth={1.8} /> },
  { path: '/verlauf', label: 'Verlauf', icon: <ChartNoAxesColumnIncreasing size={25} strokeWidth={2} /> },
  { path: '/profil', label: 'Profil', icon: <Symbol><circle cx="12" cy="7.5" r="4.6" /><path d="M12 14.5c-4.7 0-8.5 1.9-8.5 4.6 0 1.2.8 1.9 2 1.9h13c1.2 0 2-.7 2-1.9 0-2.7-3.8-4.6-8.5-4.6Z" /></Symbol> },
]

export function BottomNav({ path, onAdd }: { path: string; onAdd: () => void }) {
  const link = ({ path: to, label, icon }: (typeof items)[number]) => (
    <a key={to} href={`#${to}`} aria-current={path === to ? 'page' : undefined} className={to === '/heute' ? 'home' : ''}>{icon}<span>{label}</span></a>
  )
  return (
    <nav className="bottom-nav" aria-label="Hauptmenü">
      {items.slice(0, 2).map(link)}
      <button type="button" className="camera" onClick={onAdd} aria-label="Essen hinzufügen"><Camera size={24} strokeWidth={1.8} /></button>
      {items.slice(2).map(link)}
    </nav>
  )
}
