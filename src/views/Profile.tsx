import { ChevronRight, Download, LogOut, Target as TargetIcon } from 'lucide-react'
import { useState } from 'react'
import { useAction, useApp } from '../app.tsx'
import { BrandHeader, Field } from '../components/ui.tsx'
import { AppError, changePassword, loadEntries, saveSettings, signOut } from '../lib/api.ts'
import { entriesToCsv, shareFile } from '../lib/csv.ts'
import { today } from '../lib/dates.ts'
import { int } from '../lib/format.ts'

function PasswordForm() {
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
        setCurrent(''); setNext(''); setAgain('')
        toast('Passwort geändert')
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
  const saving = useAction()
  const exporting = useAction()
  const goals = [settings.goal_kcal && `${int(settings.goal_kcal)} kcal`, settings.goal_protein && `${settings.goal_protein} g Eiweiß`,
    settings.goal_carbs && `${settings.goal_carbs} g Kohlenhydrate`, settings.goal_fat && `${settings.goal_fat} g Fett`].filter(Boolean)
  const trimmed = name.trim()
  return (
    <main className="page profile-page">
      <BrandHeader />
      <div className="title-row"><h1>Profil</h1></div>
      <form className="card form" onSubmit={(e) => {
        e.preventDefault()
        saving.run(async () => {
          await saveSettings(user, { display_name: trimmed || null })
          setSettings({ ...settings, display_name: trimmed || null })
          toast('Name gespeichert')
        })
      }}>
        <Field label="Dein Name"><input value={name} maxLength={40} autoComplete="given-name" onChange={(e) => setName(e.target.value)} /></Field>
        {trimmed !== (settings.display_name ?? '') && <button type="submit" className="button" disabled={saving.busy}>Speichern</button>}
        {saving.error && <p className="error" role="alert">{saving.error}</p>}
      </form>
      <ul className="card rows">
        <li><a href="#/ziele"><TargetIcon size={22} /><span><strong>Tagesziele</strong><small>{goals.length ? goals.join(' · ') : 'Noch keine festgelegt'}</small></span><ChevronRight size={20} /></a></li>
        <li><button type="button" disabled={exporting.busy} onClick={() => exporting.run(async () => {
          const entries = await loadEntries('2000-01-01', '2100-01-01')
          if (entries.length === 0) throw new AppError('empty', 'Es gibt noch keine Einträge.')
          await shareFile(`panda-pax-${today()}.csv`, entriesToCsv(entries))
        })}><Download size={22} /><span><strong>Meine Daten</strong><small>{exporting.busy ? 'Wird vorbereitet …' : 'Als Tabelle (CSV) speichern'}</small></span><ChevronRight size={20} /></button></li>
      </ul>
      {exporting.error && <p className="error" role="alert">{exporting.error}</p>}
      <details className="card more"><summary>Passwort ändern</summary><PasswordForm /></details>
      <details className="card more"><summary>Datenschutz</summary>
        <p>Nur du siehst deine Einträge in der App. Wer das Supabase-Projekt verwaltet, kann sie technisch einsehen.</p>
        <p>Fotos gehen zur Auswertung an Groq und werden nicht gespeichert. Fotografiere keine Personen oder Dokumente mit.</p>
      </details>
      <details className="card more"><summary>Datenquellen</summary>
        <p>Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0, Deutsche Nährstoffdatenbank. Karlsruhe. DOI: 10.25826/Data20251217-134202-0. Lizenz: CC BY 4.0. Daten gekürzt und umformatiert.</p>
        <p>Produktdaten: Open Food Facts, Open Database License (ODbL).</p>
      </details>
      <button type="button" className="button secondary" onClick={() => signOut()}><LogOut size={20} />Abmelden</button>
    </main>
  )
}
