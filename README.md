# Panda Pax

Ein ruhiges Ernährungstagebuch für vier Personen. Essen fotografieren, Barcode scannen oder suchen, Menge prüfen, speichern.

App: https://gxdomenik-cell.github.io/Calorientracker/

## Einrichten

1. **GitHub:** Settings → Pages → Source „GitHub Actions“. Danach veröffentlicht jede Änderung auf `main` die App von selbst.
2. **Supabase:** Edge Functions → Secrets. Dort drei Einträge anlegen:

| Name | Inhalt |
|---|---|
| `GROQ_API_KEY` | Schlüssel aus dem Groq-Konto, für die Foto-Auswertung |
| `KZ_INVITE_CODE` | selbst ausgedachter Einladungscode, mindestens 12 Zeichen |
| `KZ_CONTACT` | E-Mail-Adresse, die Open Food Facts bei jeder Abfrage sieht |

Schlüssel gehören nur dorthin, nie in dieses öffentliche Repo. Suche und Tagebuch laufen auch ohne `GROQ_API_KEY`.

3. **Handy:** App-Adresse öffnen, „Zum ersten Mal hier?“, Konto anlegen. Auf dem iPhone in Safari über Teilen → „Zum Home-Bildschirm“ installieren.

## Gut zu wissen

- Die KI erkennt nur Lebensmittel und schätzt Mengen. Die Nährwerte kommen aus der Datenbank. Mengen immer prüfen, Öl und Nüsse besser wiegen.
- Fotos gehen zur Auswertung an Groq und werden nirgends gespeichert. Keine Personen oder Dokumente fotografieren.
- Jede Person sieht in der App nur eigene Einträge. Wer das Supabase-Projekt verwaltet, kann technisch alle einsehen.
- Pro Person sind acht Fotos am Tag möglich. Barcode und Suche zählen nicht mit.
- Das kostenlose Supabase-Projekt pausiert nach einer Woche ohne Nutzung und lässt sich im Dashboard wieder starten.

## Entwicklung

```
npm ci
npm run dev        # App lokal starten
npm test           # Rechnen, Datenbankregeln, Server-Funktionen
npm run build      # Bauen und auf geheime Schlüssel prüfen
npm run e2e        # Abläufe im Browser mit nachgebautem Server (vorher bauen)
```

| Ordner | Inhalt |
|---|---|
| `src/` | Oberfläche |
| `supabase/functions/` | Server-Funktionen `kz-register`, `kz-import-foods`, `kz-barcode`, `kz-scan` |
| `supabase/migrations/` | Datenbank, bereits angewendet |
| `data/bls.csv` | Nährwerte, werden beim ersten Login einmal geladen |
| `docs/design/` | Vorlagen für das Aussehen |

## Datenquellen

- Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0, Deutsche Nährstoffdatenbank. Karlsruhe. DOI: 10.25826/Data20251217-134202-0. Lizenz: CC BY 4.0. Daten gekürzt und umformatiert.
- Produktdaten: Open Food Facts, Open Database License (ODbL).
