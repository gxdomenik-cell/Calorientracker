import { Camera, ChartNoAxesColumn, House, UserRound } from 'lucide-react'

const TABS = [
  { path: '/heute', label: 'Heute', Icon: House },
  { path: '/verlauf', label: 'Verlauf', Icon: ChartNoAxesColumn },
  { path: '/profil', label: 'Profil', Icon: UserRound },
]

export function BottomNav({ path, onScan }: { path: string; onScan: () => void }) {
  return (
    <div className="dock">
      <nav className="tabs glass" aria-label="Hauptmenü" style={{ '--index': TABS.findIndex((t) => t.path === path) } as React.CSSProperties}>
        <span className="tab-mark" aria-hidden="true" />
        {TABS.map(({ path: to, label, Icon }) => (
          <a key={to} href={`#${to}`} aria-label={label} aria-current={path === to ? 'page' : undefined}><Icon size={24} strokeWidth={2.2} /></a>
        ))}
      </nav>
      <button type="button" className="snap" onClick={onScan} aria-label="Essen hinzufügen"><Camera size={27} strokeWidth={2.2} /></button>
    </div>
  )
}
