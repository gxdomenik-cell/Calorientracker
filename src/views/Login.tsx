import { useState } from 'react'
import { useAction } from '../app.tsx'
import { Scene } from '../components/Scene.tsx'
import { Field } from '../components/ui.tsx'
import { AppError, callFunction, signIn } from '../lib/api.ts'

export function Login() {
  const [register, setRegister] = useState(false)
  const [f, setF] = useState({ name: '', email: '', password: '', again: '', code: '' })
  const { busy, error, setError, run } = useAction()
  const bind = (key: keyof typeof f) => ({ value: f[key], required: true, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [key]: e.target.value }) })

  const submit = () => run(async () => {
    if (register) {
      if (f.password.length < 10) throw new AppError('password', 'Das Passwort braucht mindestens 10 Zeichen.')
      if (f.password !== f.again) throw new AppError('password', 'Die beiden Passwörter sind verschieden.')
      await callFunction('kz-register', { name: f.name.trim(), email: f.email.trim(), password: f.password, invite_code: f.code.trim() }, { login: false })
    }
    await signIn(f.email, f.password)
  })

  return (
    <main className={`page login${register ? ' register' : ''}`}>
      <section className="scene"><h1>Panda Pax</h1><Scene /></section>
      <div className="stack">
        <form className="card form" key={String(register)} onSubmit={(e) => { e.preventDefault(); submit() }}>
          {register && <Field label="Name"><input type="text" name="name" autoComplete="given-name" maxLength={40} {...bind('name')} /></Field>}
          <Field label="E-Mail"><input type="email" name="email" autoComplete="username" autoCapitalize="none" inputMode="email" {...bind('email')} /></Field>
          <Field label="Passwort" hint={register ? 'Mindestens 10 Zeichen' : undefined}>
            <input type="password" name="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 10 : undefined} {...bind('password')} />
          </Field>
          {register && <>
            <Field label="Passwort wiederholen"><input type="password" name="password2" autoComplete="new-password" {...bind('again')} /></Field>
            <Field label="Einladungscode"><input type="text" name="code" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} {...bind('code')} /></Field>
            <p className="small">Ab 16 Jahren. Wer das Supabase-Projekt verwaltet, kann Einträge technisch einsehen. Fotos und geschriebene Mahlzeiten gehen zur Auswertung an Groq, Fotos werden nicht gespeichert.</p>
          </>}
          {error && <p className="error" role="alert">{error}</p>}
          <button type="submit" className="button" disabled={busy}>{busy ? 'Moment …' : register ? 'Konto anlegen' : 'Anmelden'}</button>
        </form>
        <button type="button" className="button quiet" onClick={() => { setRegister(!register); setError(null) }}>{register ? 'Ich habe schon ein Konto' : 'Neues Konto'}</button>
        {!register && <p className="small center">Passwort vergessen? Frag Sandra.</p>}
      </div>
    </main>
  )
}
