import { BookOpen, ChevronRight, FileDown, KeyRound, LogOut, ShieldCheck } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useAction, useApp, useData } from '../app.tsx'
import { Looks } from '../components/Looks.tsx'
import { Picture } from '../components/Picture.tsx'
import { Reminder } from '../components/Reminder.tsx'
import { Scene } from '../components/Scene.tsx'
import { Field, Panda, Sheet } from '../components/ui.tsx'
import { AppError, changePassword, loadDiaryDays, loadEntries, loadSips, loadWeights, saveSettings, signOut } from '../lib/api.ts'
import { entriesToCsv, shareFile } from '../lib/csv.ts'
import { today } from '../lib/dates.ts'
import { dec, int } from '../lib/format.ts'
import { sortOf } from '../lib/monsters.ts'
import { pushOff } from '../lib/push.ts'
import { streak } from '../lib/streak.ts'
import { GOAL_NAMES } from './Setup.tsx'

function PasswordForm({ onDone }: { onDone: () => void }) {
  const { toast } = useApp()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const { busy, error, run } = useAction()
  return (
    <form className="form" onSubmit={(e) => {
      e.preventDefault()
      run(async () => {
        if (next.length < 10) throw new AppError('password', 'Das neue Passwort braucht mindestens 10 Zeichen.')
        if (next !== again) throw new AppError('password', 'Die beiden neuen Passwörter sind verschieden.')
        await changePassword(current, next)
        toast('Passwort geändert')
        onDone()
      })
    }}>
      <Field label="Aktuelles Passwort"><input type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
      <Field label="Neues Passwort" hint="Mindestens 10 Zeichen"><input type="password" autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} /></Field>
      <Field label="Neues Passwort wiederholen"><input type="password" autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} /></Field>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" className="button" disabled={busy}>Passwort ändern</button>
    </form>
  )
}

export function Profile() {
  const { user, settings, setSettings, toast } = useApp()
  const [name, setName] = useState(settings.display_name ?? '')
  const [open, setOpen] = useState<'password' | 'privacy' | 'sources' | null>(null)
  const saving = useAction()
  const exporting = useAction()
  const leaving = useAction()
  const goal = settings.goal_type && GOAL_NAMES[settings.goal_type]
  const days = useData('days', loadDiaryDays).data ?? []
  // Wer noch keine Karte hat, soll auch hier nichts davon lesen
  const insider = useData('sips', loadSips).data?.some((s) => sortOf(s)) ?? false
  const run = streak(days, today())
  const weights = useData('weights', loadWeights).data ?? []
  // Weg vom ersten eingetragenen Gewicht bis zum Wunschgewicht
  const now = weights.at(-1)?.weight_kg ?? settings.weight_kg
  const from = weights[0]?.weight_kg ?? settings.weight_kg
  const to = settings.goal_type === 'maintain' ? null : settings.target_kg
  const done = from !== null && now !== null && to !== null && from !== to ? Math.min(1, Math.max(0, (from - now) / (from - to))) : 0
  const trimmed = name.trim()
  const saveName = () => {
    if (trimmed === (settings.display_name ?? '')) return
    saving.run(async () => {
      await saveSettings(user, { display_name: trimmed || null })
      setSettings({ ...settings, display_name: trimmed || null })
      toast('Name gespeichert')
    })
  }
  const row = (icon: ReactNode, text: string, onClick: () => void, busy = false) =>
    <li><button type="button" disabled={busy} onClick={onClick}><i>{icon}</i><span>{text}</span><ChevronRight size={20} /></button></li>
  return (
    <main className="page profile">
      <section className="scene"><h1 className="visually-hidden">Profil</h1><Scene /></section>
      <div className="stack">
        <section className="card who">
        <input className="own-name" value={name} maxLength={40} autoComplete="given-name" placeholder="Dein Name" aria-label="Dein Name" enterKeyHint="done"
          onChange={(e) => setName(e.target.value)} onBlur={saveName} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
          <ul className="facts">
            {([['fire', run.current, 'in Folge'], ['trophy', run.best, 'Rekord'], ['calendar', days.length, days.length === 1 ? 'Tag' : 'Tage']] as const).map(([pic, n, text]) =>
              <li key={pic}><Picture name={pic} size={36} /><strong>{int(n)}</strong><span>{text}</span></li>)}
          </ul>
        </section>
        {saving.error && <p className="error" role="alert">{saving.error}</p>}
        <a className="card goal-card" href="#/ziele"><Picture name={goal?.picture ?? 'balance'} size={64} />
          <p><strong>{goal?.name ?? 'Mein Ziel'}</strong><span>{settings.goal_kcal ? `${int(settings.goal_kcal)} kcal am Tag` : 'Noch offen'}</span></p><ChevronRight size={22} />
          {to !== null && <div className="way"><div className="way-bar" role="progressbar" aria-label={`${dec(now)} kg, Ziel ${dec(to)} kg`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(done * 100)}>
            <b style={{ width: `${done * 100}%` }} /><span style={{ position: 'absolute', bottom: 0, left: `${6 + done * 88}%` }}><Panda /></span></div>
            <span>{dec(from)} kg</span>{now !== from && <strong>jetzt {dec(now)} kg</strong>}<span>{dec(to)} kg</span></div>}</a>
        <a className="card friends-card" href="#/freunde"><span className="heads" aria-hidden="true"><Panda /><Panda /><Panda /></span><strong>Freunde</strong><ChevronRight size={22} /></a>
        <Reminder />
        <Looks />
        <ul className="card rows">
          {row(<FileDown size={22} />, exporting.busy ? 'Wird vorbereitet …' : 'Meine Daten als Tabelle', () => exporting.run(async () => {
            const entries = await loadEntries('2000-01-01', '2100-01-01')
            if (entries.length === 0) throw new AppError('empty', 'Es gibt noch keine Einträge.')
            await shareFile(`panda-pax-${today()}.csv`, entriesToCsv(entries))
          }), exporting.busy)}
          {row(<KeyRound size={22} />, 'Passwort ändern', () => setOpen('password'))}
          {row(<ShieldCheck size={22} />, 'Datenschutz', () => setOpen('privacy'))}
          {row(<BookOpen size={22} />, 'Quellen', () => setOpen('sources'))}
          {row(<LogOut size={22} />, 'Abmelden', () => leaving.run(async () => { await pushOff().catch(() => {}); await signOut() }), leaving.busy)}
        </ul>
        {exporting.error && <p className="error" role="alert">{exporting.error}</p>}
      </div>
      {open === 'password' && <Sheet title="Passwort ändern" onClose={() => setOpen(null)}><PasswordForm onDone={() => setOpen(null)} /></Sheet>}
      {open === 'privacy' && <Sheet title="Datenschutz" onClose={() => setOpen(null)}>
        <p>Nur du siehst deine Einträge, deine Rezepte und deine Körperdaten in der App. Wer das Supabase-Projekt verwaltet, kann sie technisch einsehen.</p>
        <p>Freunde sehen deinen Namen und deine Tage in Folge{insider ? ' und deine Sammelkarten' : ''}. Dein Essen von heute sehen sie nur, wenn du es dort einschaltest.</p>
        <p>Fotos, Speisekarten, Bildschirmfotos deiner Uhr, Sprachaufnahmen und geschriebene Mahlzeiten gehen zur Auswertung an Groq. Bilder und Aufnahmen werden nicht gespeichert. Fotografiere keine Personen oder Dokumente mit.</p>
        <p>Schaltest du Nachrichten aufs Handy ein, wird die Adresse deines Handys beim Mitteilungsdienst von Apple, Google, Mozilla oder Microsoft gespeichert, bis du sie ausschaltest oder dich abmeldest. Aus deinem Tagebuch geht nichts darüber. Feuerst du jemanden an, steht dein Name in der Nachricht, verschlüsselt bis zum Handy der anderen Person.</p>
        <p>Barcodes und Markennamen werden bei Open Food Facts nachgeschlagen, ohne deinen Namen. Die Packungsbilder lädt dein Handy direkt von dort.</p>
      </Sheet>}
      {open === 'sources' && <Sheet title="Quellen" onClose={() => setOpen(null)}>
        <p>Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0, Deutsche Nährstoffdatenbank. Karlsruhe. DOI: 10.25826/Data20251217-134202-0. Lizenz: CC BY 4.0. Daten gekürzt und umformatiert.</p>
        <p>Produktdaten: Open Food Facts, Open Database License (ODbL). Packungsbilder: Open Food Facts, CC BY-SA 3.0.</p>
        <p>Burger King: burgerking.de. Subway: Nährwertinformationen Deutschland, November 2026. McDonald’s und KFC: Open Food Facts, zum Teil von der Karte anderer Länder.</p>
        <p>Koffein in Getränken: Bundesinstitut für Risikobewertung (BfR), Fragen und Antworten zu Koffein. Bei Dosen und Flaschen gelten die Angaben der Packung.</p>
        <p>Essensbilder: Fluent Emoji von Microsoft, MIT-Lizenz.</p>
      </Sheet>}
    </main>
  )
}
