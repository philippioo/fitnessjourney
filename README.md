# Fitnessjourney

Ernährung per Foto, Gewicht mit ehrlicher Prognose, Körpermaße, Fortschrittsfotos mit Vorher/Nachher und Schritte – in einer App fürs Handy.
Läuft als **Progressive Web App (PWA)** auf GitHub Pages, offline-fähig, ohne Konto, ohne Server. **Alle Daten und Fotos bleiben auf deinem Gerät.**

---

## Funktionen

| Bereich | Was es kann |
|---|---|
| **Heute** | Kalorien übrig (Ring), Eiweiß/Kohlenhydrate/Fett, Energiebilanz (Verbrauch inkl. Schritte − Gegessenes), Gewichtstrend mit Prognose, Wochenübersicht |
| **Ernährung** | Mahlzeit per **Kamera/Galerie**, **KI-Schätzung** (Claude oder OpenAI, eigener API-Schlüssel), Fallback: **Lebensmittelliste** (≈ 50 Einträge, Gramm oder Portion), **Vorlagen**, **Schnell-Eintrag**. Alles vor dem Speichern editierbar. Tagesübersicht, Foto-Historie. |
| **Fortschritt** | **Gewicht** (7-Tage-Trend, Ziel, Prognose per Regression, ehrliche Einordnung), **Maße** (Bauch, Taille, Brust, Hüfte, Hals, Arme, Oberschenkel; Vergleich erste ↔ letzte Messung), **Fotos** (vorne/seite/hinten, Gewicht automatisch dazu, **Schieberegler** oder **nebeneinander**) |
| **Schritte** | **Health-Connect-Export importieren** (ZIP aus Google Drive), **CSV/JSON-Import**, **Live-Zähler** (Bewegungssensor), Handeintrag, 7/30-Tage-Verlauf, Kalorien durch Schritte |
| **Mehr** | Profil & Ziele, Kalorien- und Makroziele, KI-Einstellungen, Backup/Restore (JSON inkl. Fotos), Speicherbelegung |

---

## Starten (lokal)

Voraussetzung: [Node.js](https://nodejs.org) 20+.

```bash
npm install
npm run dev       # http://localhost:5173/fitnessjourney/
npm test          # Berechnungen, Importe, KI-Antwort, Schrittzähler
npm run build     # fertige App in dist/
npm run preview   # gebaute App: http://localhost:4173/fitnessjourney/
```

## Auf GitHub Pages veröffentlichen

1. Auf GitHub ein **öffentliches** Repository `fitnessjourney` anlegen (leer, ohne README).
2. Diesen Ordner hochladen, **ohne** `node_modules/` und `dist/`.
   - Mit Git: `git init && git add . && git commit -m "Start" && git branch -M main && git remote add origin https://github.com/<name>/fitnessjourney.git && git push -u origin main`
   - Oder im Browser „uploading an existing file“ und den Ordnerinhalt hineinziehen (im Finder vorher **⌘ + ⇧ + .**, damit `.github/` mitkommt).
3. Im Repo **Settings → Pages → Source: „GitHub Actions“**.
4. Der Workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) testet, baut und veröffentlicht bei jedem Push auf `main`. Nach 1–2 Minuten: `https://<name>.github.io/fitnessjourney/`.

> Anderer Repo-Name? `BASE` in `vite.config.ts` und die Pfade in `index.html` anpassen.

### Aufs Handy (Android)
Adresse in **Chrome** öffnen → **⋮ → „App installieren“**. Danach startet sie wie eine normale App. Lange auf das App-Icon drücken zeigt die Abkürzungen „Mahlzeit fotografieren“ und „Gewicht eintragen“.
iPhone: Safari → Teilen → „Zum Home-Bildschirm“.

---

## Wie gerechnet wird

- **Grundumsatz** nach Mifflin-St Jeor (Geschlecht, Alter, Größe, aktuelles Gewicht).
- **Alltag** = Grundumsatz × Aktivitätsfaktor (Bürojob 1,2). Darin stecken schon ~3.000 Schritte.
- **Schritte** darüber: Schritte × Gewicht × 0,0005 kcal (vorsichtig; 10.000 Schritte bei 116 kg ≈ 400 kcal).
- **Kalorienziel** = Alltag − Defizit (Standard 600 kcal), nie unter 1.500 kcal (Männer) bzw. 1.200 kcal (Frauen). Schritte **erhöhen das Defizit**, geben aber kein zusätzliches Essen frei – Verbrauchsschätzungen sind fast immer zu optimistisch.
- **Eiweiß** = 1,6 g je kg **Zielgewicht**, Fett 30 % der Kalorien, Rest Kohlenhydrate.
- **Gewichtstrend** = gleitender 7-Tage-Schnitt. **Prognose** = lineare Regression über die letzten 28 Tage (mind. 4 Messungen über 10 Tage). Die Einordnung sagt klar, ob das Tempo fürs Ziel reicht.

---

## KI-Foto-Analyse

Datei: [`src/lib/ai.ts`](src/lib/ai.ts)

- Unter **Mehr → KI** Anbieter wählen (Claude oder OpenAI-kompatibel), **eigenen API-Schlüssel** eintragen, Modell anpassen (Standard: `claude-haiku-5-5` bzw. `gpt-4o-mini`).
- Das Foto wird auf max. 1600 px verkleinert (entfernt dabei auch GPS-Metadaten) und **direkt** an den Anbieter geschickt. Es gibt keinen eigenen Server.
- Die KI liefert Lebensmittel mit Gramm, kcal und Makros als JSON. Alles bleibt vor dem Speichern editierbar.
- **Kosten:** grob 0,1–1 Cent pro Foto. **Ausgabenlimit beim Anbieter setzen.**
- **Sicherheit:** Der Schlüssel liegt nur in der Datenbank dieses Geräts und wird nicht ins Backup geschrieben. Wer dein entsperrtes Handy hat, könnte ihn sehen – deshalb das Limit.
- Ohne Schlüssel: Foto wird trotzdem gespeichert, Werte über Lebensmittelliste, Vorlagen oder Schnell-Eintrag.

---

## Schritte: was automatisch geht und was nicht

**Ehrlich vorweg:** Eine Web-App kann **nicht** direkt auf Health Connect zugreifen, und Browser stoppen Sensoren, sobald die App im Hintergrund ist. Google Fit hat keine nutzbare Schnittstelle mehr (ersetzt durch Health Connect). Deshalb gibt es drei Wege:

### 1. Health-Connect-Export (empfohlen, fast automatisch)
Android 16+ kann alle Gesundheitsdaten regelmäßig als ZIP exportieren:
1. Einstellungen → Sicherheit & Datenschutz → Datenschutz → **Health Connect** → Daten verwalten → **Sichern und wiederherstellen → Geplanter Export** (Menünamen je nach Version leicht anders).
2. **Täglich** und Ziel **Google Drive** wählen.
3. In der App: Schritte → **Importieren** → in der Dateiauswahl Drive → `Health Connect.zip`.

Die App öffnet die darin enthaltene SQLite-Datenbank direkt im Browser ([sql.js](https://sql.js.org)), sucht die Schritt-Tabelle, summiert pro Tag (mit Zeitzone) und nimmt pro Tag die Quelle mit den meisten Schritten – Handy und Uhr werden so nicht doppelt gezählt.
Datei: [`src/lib/stepsImport.ts`](src/lib/stepsImport.ts). Das Export-Schema ist nicht offiziell dokumentiert; die Tabelle wird deshalb anhand der Spalten (`count`, `start_time`) erkannt.

### 2. CSV/JSON-Import
`2027-01-05;8421` oder `05.01.2027,8421` (eine Zeile pro Tag oder pro Intervall – wird summiert), JSON als `[{"date":"2027-01-05","steps":8421}]` oder `{"2027-01-05":8421}`.

### 3. Live-Zähler (Bewegungssensor)
DeviceMotion mit Spitzen-Erkennung (siehe [`src/lib/pedometer.ts`](src/lib/pedometer.ts)), Tageswechsel um Mitternacht automatisch, optional bleibt der Bildschirm an (Wake Lock). Zählt **nur bei geöffneter App** – gut für einen Spaziergang, nicht für den ganzen Tag.

**Zusammenführen:** Pro Tag gewinnt ein Handeintrag, sonst der höchste Wert aller Quellen.

### Wirklich automatisch im Hintergrund: Android-Hülle
Für Schritte ohne jedes Antippen braucht es eine **native Hülle**, weil nur Apps Health Connect lesen dürfen. Der sauberste Weg:

1. **Capacitor** um diese Web-App legen: `npm i @capacitor/core @capacitor/cli @capacitor/android && npx cap init Fitnessjourney de.philipp.fitness --web-dir dist && npx cap add android`
2. Ein Health-Connect-Plugin einbinden (z. B. `capacitor-health-connect` aus der Community oder ein kleines eigenes Plugin mit der offiziellen Bibliothek `androidx.health.connect:connect-client`), Berechtigung `android.permission.health.READ_STEPS` im Manifest.
3. Beim App-Start und per `WorkManager` (z. B. stündlich) `readRecords(StepsRecord)` lesen und über das Plugin an die Web-App geben, die sie mit `bulkSteps('healthconnect', …)` speichert – die Datenhaltung bleibt identisch.
4. Mit Android Studio eine APK bauen und per Datei installieren (kein Play Store nötig).

Aufwand: etwa ein Nachmittag. Die Web-Version bleibt parallel nutzbar.

---

## Daten & Backup

- **IndexedDB** über [Dexie](https://dexie.org), Fotos als Blobs (max. 1600 px, dazu ein 360-px-Vorschaubild). Schema: [`docs/datenbank.md`](docs/datenbank.md).
- Die App bittet um **dauerhaften Speicher**. Trotzdem: Browserdaten löschen oder App deinstallieren = Daten weg. **Regelmäßig sichern.**
- **Backup:** Mehr → Backup sichern (JSON, Fotos optional als Base64). Am Handy über das Teilen-Menü direkt nach Drive.
- **Wiederherstellen:** „Ergänzen“ (nur Fehlendes) oder „Alles ersetzen“. Der eigene API-Schlüssel bleibt erhalten.

---

## Projektstruktur

```
fitnessjourney/
├─ README.md · index.html · vite.config.ts · package.json · tsconfig.json
├─ .github/workflows/deploy.yml     Test + Build + Deploy auf GitHub Pages
├─ public/icons/                    App-Icons (192, 512, maskable, Apple)
├─ docs/datenbank.md                Tabellen und Felder
├─ src/
│  ├─ main.tsx · App.tsx · styles.css     Einstieg, Navigation, dunkles Design
│  ├─ domain/      types.ts, calc.ts (Energie, Makros, Trend, Prognose), foods.ts, dates.ts
│  ├─ db/          schema.ts (Dexie), repo.ts (Schreibzugriffe), settings.ts (Profil, KI)
│  ├─ lib/         ai.ts (Vision-API), stepsImport.ts (Health Connect, CSV, JSON),
│  │               pedometer.ts (Sensor), image.ts (Verkleinern), backup.ts, download.ts
│  ├─ features/
│  │  ├─ dashboard/   Heute
│  │  ├─ food/        FoodView, MealSheet (Foto, KI, Lebensmittel, Vorlagen, Schnell)
│  │  ├─ progress/    Gewicht, Maße, Fotos (Vergleich)
│  │  ├─ steps/       StepsView, useLiveSteps
│  │  └─ settings/    Profil, KI, Backup
│  └─ ui/          common.tsx (Ring, Balken, Sheet, Icons), LineChart.tsx
└─ tests/          calc.test.ts, import.test.ts
```

## Technik
TypeScript · React 18 · Vite 6 · vite-plugin-pwa · Dexie 4 · sql.js · fflate · Vitest

## Datenschutz
Kein Tracking, keine Analyse, kein Server. Schriften sind eingebaut. Daten verlassen das Gerät nur, wenn du ein Foto zur KI schickst (an den von dir gewählten Anbieter) oder ein Backup teilst. Kalorien- und KI-Werte sind Schätzungen, keine medizinische Beratung.
