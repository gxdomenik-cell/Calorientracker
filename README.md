# Panda Pax

Ein ruhiges Ernährungstagebuch für vier Personen. Essen fotografieren, Barcode vor die Kamera halten oder suchen, Menge prüfen, speichern.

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

3. **Handy:** App-Adresse öffnen, „Neues Konto“, Einladungscode eingeben. Danach fragt die App nach dem Ziel. Auf dem iPhone in Safari über Teilen → „Zum Home-Bildschirm“ installieren.

## So rechnet die App das Tagesziel

`src/lib/plan.ts`, reine Formeln ohne KI:

1. Grundumsatz nach Mifflin-St Jeor aus Geschlecht, Alter, Größe und Gewicht.
2. Mal Bewegung: 1,2 / 1,375 / 1,55 / 1,725.
3. Abnehmen zieht ab, Zunehmen legt etwas drauf (100 bis 400 g pro Woche), Bulking deutlich mehr (2 bis 3 kg pro Monat), Halten bleibt gleich. Ein Kilo entspricht 7.700 kcal, das Tempo ist wählbar.
4. Unter 1.200 (Frau), 1.500 (Mann) oder 1.350 kcal (divers) muss man bestätigen, dass das nicht gesund ist, unter 18 Jahren schon ab 15 % unter dem Bedarf. Tiefer als 800 kcal rechnet die App nicht, unter 18 nicht tiefer als die drei Werte oben. Dann zeigt sie das tatsächliche Tempo. Bei Untergewicht wird kein Abnehmen berechnet.
5. Eiweiß 1,8 g je Kilo (Halten 1,4 g), Fett 30 % der Kalorien, der Rest Kohlenhydrate. Alles lässt sich überschreiben.

## So arbeitet der Scan

Eine Kamera mit vier Arten, die sich darin umschalten lassen. Hält man den Kamera-Knopf gedrückt, steigen alle Wege zum Eintragen auf: KI-Scan, Barcode, Tabelle und Speisekarte, daneben Text, Einsprechen, Rezepte und eigene Werte, dann Imbiss, Bäcker, Getränke und Baukasten. Die Seite hinter dem Plus einer Mahlzeit bleibt dafür schlicht: Mahlzeit, Suche und Listen.

- **KI-Scan:** Der Auslöser schickt das Foto zur Auswertung. Große Barcodes liest das Handy nebenbei selbst.
- **Barcode:** Das Handy liest von allein, aber nur, was im kleinen Viereck liegt.
- **Tabelle:** Der Auslöser schickt nur den Rahmen zur Auswertung.
- **Speisekarte:** Der Auslöser schickt eine Seite der Karte zur Auswertung. Die KI liest die Gerichte ab und schätzt die Mengen, die Nährwerte kommen so weit wie möglich aus der Datenbank. Die App sortiert danach, was heute noch reinpasst (`src/lib/menu.ts`). Alles ist als KI-Schätzung gekennzeichnet.
- Erlaubt der Browser kein Live-Bild, öffnet derselbe Knopf die Kamera des Handys.

Was dabei herauskommt:

- **Packung:** Die KI liest Marke und Sorte ab. Gesucht wird erst in den eigenen Produkten, dann in der Markenliste, dann bei Open Food Facts. Ist die Sorte nicht eindeutig, stehen mehrere zur Wahl.
- **Teller:** Die KI nennt Zutaten und schätzt Gramm, die Nährwerte kommen aus dem Bundeslebensmittelschlüssel.
- **Nährwerttabelle:** wird abgelesen und als eigenes Produkt gespeichert.
- **Text:** „2 Eier und ein Brot mit Butter“ genügt. Die KI zerlegt den Satz, die Nährwerte kommen auch hier aus der Datenbank.
- **Einsprechen:** Die Aufnahme wird aufgeschrieben und läuft danach denselben Weg wie ein Text. Sie bleibt im Arbeitsspeicher und wird nirgends gespeichert.
- „Stimmt nicht?“ wertet dasselbe Foto mit einem Hinweis noch einmal aus.

## So arbeitet die Suche

Beim Tippen sucht die App in zwei Listen gleichzeitig: 7.140 Lebensmittel ohne Marke aus dem Bundeslebensmittelschlüssel und 40.000 Markenprodukte, die in Deutschland verkauft werden. Tippfehler wie „Milca“ gleicht sie aus. „Weitere Marken suchen“ fragt zusätzlich direkt bei Open Food Facts nach.

## So arbeitet der Bäcker

- `src/data/bakery.ts` nennt, was beim Bäcker in der Theke liegt, mit Alltagsnamen (Semmel, Schrippe, Weckle …). Die Nährwerte kommen aus der Lebensmittelliste (BLS). Das Gewicht je Stück ist ein Richtwert aus üblichen Packungsangaben und lässt sich beim Eintragen ändern.
- `src/data/shops.ts` enthält Backwaren aus Supermärkten. `scripts/shops.mjs` erzeugt die Datei aus einer von Hand gewählten Liste von Strichcodes, die Nährwerte stammen aus Open Food Facts. „Backecke“ heißt frisch aus dem Markt, „Aus der Packung“ meist zum Aufbacken.
- Kaufland, Lidl und Aldi nennen im Internet keine Nährwerte zu loser Ware. Ihre Backecken (`FRESH` in `src/data/bakery.ts`) zeigen deshalb, was es dort laut Markt gibt, gerechnet mit den üblichen Werten der Sorte. In der App steht dort „Übliche Werte“.
- Bei fünf Sorten (`TYPICAL`, etwa Franzbrötchen) weicht der Bundeslebensmittelschlüssel stark von allem ab, was es zu kaufen gibt. Dort gilt ein echtes Produkt nahe am Mittelwert.
- Die Bilder der Backwaren zeichnet `scripts/rolls.mjs`.

## Imbiss, Getränke und Baukasten

- `src/data/snacks.ts`, `src/data/drinks.ts` und `src/data/kit.ts` nennen nur Namen, Größen und den Eintrag in der Lebensmittelliste. Marken wie Coca-Cola oder Monster tragen die Werte der Packung aus Open Food Facts. Alle Größen sind übliche Werte und lassen sich beim Eintragen ändern.
- Ketten (`src/data/chains.ts`): Burger King und Subway mit den Werten, die sie selbst für Deutschland veröffentlichen. Die Seiten von McDonald’s und KFC lassen sich nicht automatisch lesen, dort kommen die Werte aus Open Food Facts, zum Teil von der Karte anderer Länder. Wozu sich nichts findet (`LIKE` in `src/lib/snacks.ts`), gelten die Werte des gleichen Gerichts einer anderen Kette, in der App steht dort „Übliche Werte“. `scripts/chains.mjs` erzeugt die Datei und lässt Zeilen weg, deren Angaben nicht zusammenpassen.
- Koffein (`src/lib/caffeine.ts`): Richtwerte des BfR für Kaffee, Tee, Cola und Kakao, bei Dosen die Angabe der Packung. Auf „Heute“ erscheint die Zeile nur, wenn etwas mit Koffein eingetragen ist.
- Der Baukasten rechnet jede Zutat einzeln. Die Bilder zeichnen `scripts/snacks.mjs` und `scripts/kit.mjs`.
- `src/lib/fluid.ts` entscheidet, was ein Getränk ist. Alles Getrunkene im Tagebuch zählt von allein im Wasserzähler mit, auch nach dem Ändern oder Löschen. In `kz_daily` steht nur, was jemand mit dem Plus dazugetippt hat. Suppe, Soße, Öl, Sirup und Eis zählen nicht, Milch im Müsli auch nicht.

## Lieblinge

Ganze Mahlzeiten unter eigenem Namen (`kz_favorites`). Ein Tipp auf „Heute“ trägt sie ein, der nächste nimmt sie zurück.

## Stammlokale

Ein Lokal hat Name und Bild (`kz_places`), seine Gerichte sind Lieblinge mit `place_id`. Verschwindet das Lokal, gehen seine Gerichte mit, Einträge im Tagebuch bleiben. `src/lib/places.ts` kennt die Bilder und findet zum Namen das passende.

## Freunde

Die Datenbankfunktion `kz_friends()` ist die einzige Stelle, die etwas über andere verrät: Name, Tage in Folge und Rekord. Das Essen von heute nur, wenn die Person es selbst einschaltet (`kz_settings.share_food`). Nie Gewicht, Ziele, E-Mail oder die Kennung des Kontos. Dazu kommt ein zufälliges Zeichen (`kz_members.handle`), das nur zum Anfeuern taugt.

Anfeuern: Freund antippen, „Anfeuern“. Die Funktion `kz-cheer` merkt es sich (`kz_cheers`) und schickt sofort eine Nachricht an die Handys, auf denen die Person „Anfeuern aufs Handy“ eingeschaltet hat. Der Text ist bis zum Gerät verschlüsselt (RFC 8291), der Mitteilungsdienst kann ihn nicht lesen. Ohne Nachricht aufs Handy erscheint beim nächsten Öffnen ein Pop-up. Dieselbe Person lässt sich alle zehn Minuten anfeuern.

## Nachrichten aufs Handy

1. Wer sie im Profil, bei „Freunde“ oder im Pop-up einschaltet, meldet das Gerät beim Mitteilungsdienst des Herstellers an. Gespeichert werden dessen Adresse, die Schlüssel für verschlüsselte Nachrichten und was gewünscht ist: Uhrzeit der Erinnerung am Abend, Anfeuerungen (`kz_push`). iPhones erlauben das nur, wenn die App auf dem Home-Bildschirm liegt.
2. `pg_cron` ruft zu jeder vollen Stunde am Abend die Funktion `kz-remind` auf. Sie weist sich mit einem Kennwort aus, das die Migration selbst erzeugt und im Tresor der Datenbank ablegt.
3. `kz-remind` stößt nur Geräte an, deren Person heute noch nichts eingetragen hat. Der Text dieser Erinnerung steht fest in `public/push.js`, über den Dienst geht nichts aus dem Tagebuch.
4. Das Schlüsselpaar dafür erzeugt `kz-remind` beim ersten Aufruf und legt es ebenfalls im Tresor ab.

## So arbeiten die Rezepte

- 48 Rezepte liegen in `src/data/recipes.ts`. Darin stehen nur Zutaten und Mengen, die Nährwerte kommen aus der Lebensmittelliste (BLS). Fehlt eine Zutat dort, fällt das Rezept weg, statt falsch zu rechnen.
- Eigene Rezepte liegen in der Tabelle `kz_recipes`. Nur die Person, die sie angelegt hat, sieht sie.
- Die Vorschläge (`src/lib/dishes.ts`) teilen die Kalorien, die vom Tag übrig sind, auf die offenen Mahlzeiten auf. Danach zählen Eiweiß, Ziel und Abwechslung: beim Abnehmen kommt Leichtes und Sättigendes zuerst, beim Zunehmen und Bulking Gehaltvolles, auch mit größerer Portion.
- Gegessen wird in Portionen oder in genauen Gramm. Die Gramm beziehen sich auf das fertige Gericht. Wie viel es wiegt, ist bei den mitgelieferten Rezepten geschätzt (`cooked`), bei eigenen lässt es sich eintragen (`weight`), sonst gilt die Summe der Zutaten.
- Eingetragen wird erst nach einem Blick auf die Seite „Prüfen“.

## Bewegung

Eine Web-App kommt an Apple Health und an die Gesundheitsdaten von Android nicht heran. Der Weg, der mit jedem Handy und jeder Uhr geht: Bildschirmfoto der Uhr- oder Health-App auswählen, die KI liest Schritte, Puls und Kalorien ab, die Person bestätigt. Eintippen geht auch. Die Seite hat ein eigenes Zeichen im Menü unten, auf „Heute“ steht die Zeile erst, wenn für den Tag etwas eingetragen ist. Die Werte stehen in `kz_daily`.

Gegengerechnet wird in `src/lib/moves.ts`: Im Tagesziel steckt die normale Bewegung schon (Tagesbedarf minus Grundumsatz). Dazu kommt nur, was darüber hinausgeht. Zeigt eine App nur den Gesamtverbrauch, zieht die App vorher den Ruheverbrauch ab, am laufenden Tag den bis zur aktuellen Uhrzeit.

## Neue Versionen

`src/lib/worker.ts` findet eine neue Version beim Öffnen und jedes Mal, wenn die App wieder nach vorn kommt. Ist sie ganz geladen und gibt gerade niemand etwas ein (`src/lib/update.ts`), erscheint die große Ladeseite und die App wechselt von allein. Danach kommt einmal der Bericht: Seite für Seite mit Schritten, die der Reihe nach abgehakt werden. „Weiter“ geht erst, wenn alle Schritte zu sehen waren und genug Zeit zum Lesen war. Überspringen geht nicht, nach einem Neustart geht es auf derselben Seite weiter. Zu größeren Neuerungen gehören deshalb in `src/data/news.ts` eine neue `id` und neue Seiten. Ohne neue `id` kommt nur die Ladeseite.

## Gut zu wissen

- Kleine Nachrichten (`NOTES` in `src/data/news.ts`): Ein neuer Eintrag am Ende erscheint nach dem Laden einmal zum Wegtippen. Wer mehrere verpasst hat, sieht sie der Reihe nach.
- Barcode: Klappt es nicht gleich, sucht die App auch etwas neben dem Viereck und mit gedrehtem Bild. Gelesen wird nur, was mittig im Viereck liegt.
- Kamera auf Android (`src/lib/camera.ts`): Hat das Handy hinten mehrere Kameras, nimmt die App die Hauptkamera mit der Nummer 0. Nur sie stellt überall scharf und hat Licht. Das Zeichen für das Licht erscheint, sobald der Browser eins meldet. Firefox und iPhones ohne diese Meldung zeigen es nicht.
- Die KI erkennt nur Lebensmittel und schätzt Mengen. Die Nährwerte kommen aus der Datenbank. Mengen immer prüfen, Öl und Nüsse besser wiegen.
- Fotos, Speisekarten, Bildschirmfotos der Uhr, Aufnahmen und geschriebene Mahlzeiten gehen zur Auswertung an Groq. Bilder und Aufnahmen werden nirgends gespeichert. Keine Personen oder Dokumente fotografieren.
- Jede Person sieht in der App nur eigene Einträge, dazu auf der Seite „Freunde“, was dort beschrieben ist. Wer das Supabase-Projekt verwaltet, kann technisch alle einsehen.
- Pro Person sind acht Fotos (auch Speisekarten), sechs Bildschirmfotos der Uhr, zwanzig Texte und zwanzig Aufnahmen am Tag möglich. Barcode und Suche zählen nicht mit.
- Das kostenlose Supabase-Projekt pausiert nach einer Woche ohne Nutzung und lässt sich im Dashboard wieder starten.

## Entwicklung

```
npm ci
npm run dev        # App lokal starten
npm test           # Rechnen, Datenbankregeln, Server-Funktionen
npm run build      # Bauen und auf geheime Schlüssel prüfen
npm run demo       # Testversion mit Beispieldaten nach dist-demo/ bauen, ohne echten Server
npm run e2e        # Abläufe im Browser mit nachgebautem Server (vorher bauen)
```

| Ordner | Inhalt |
|---|---|
| `src/` | Oberfläche |
| `demo/` | Testversion mit nachgebautem Server, vor jeder Veröffentlichung zum Ausprobieren |
| `supabase/functions/` | Server-Funktionen `kz-register`, `kz-import-foods`, `kz-import-products`, `kz-barcode`, `kz-scan` |
| `supabase/migrations/` | Datenbank, bereits angewendet |
| `data/bls.csv` | Nährwerte, werden beim ersten Login einmal geladen |
| `data/products.tsv` | Markenprodukte aus dem Gesamtauszug von Open Food Facts, erzeugt mit `scripts/products.mjs`, einmal mit `kz-import-products` geladen |
| `src/assets/food/` | Bilder der Lebensmittel, erzeugt mit `scripts/food.mjs` |
| `docs/design/` | Vorlagen für das Aussehen |

## Datenquellen

- Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0, Deutsche Nährstoffdatenbank. Karlsruhe. DOI: 10.25826/Data20251217-134202-0. Lizenz: CC BY 4.0. Daten gekürzt und umformatiert.
- Produktdaten, auch `data/products.tsv` und `src/data/shops.ts` (gekürzt und umformatiert, ebenfalls ODbL): Open Food Facts, Open Database License (ODbL). Produktfotos: Open Food Facts, CC BY-SA 3.0.
- Bilder der Lebensmittel: Fluent Emoji von Microsoft, MIT-Lizenz, siehe `src/assets/food/LICENSE.txt`.
