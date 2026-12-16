# Datenbank-Schema (IndexedDB `fitnessjourney`, Version 1)

| Tabelle | Schlüssel 🔑 / Index 🔎 | Felder |
|---|---|---|
| `meals` | `id` 🔑, `date` 🔎, `createdAt` 🔎 | `time` (HH:MM), `slot` (fruehstueck/mittag/abend/snack), `name`, `items[]` (name, grams?, kcal, protein, carbs, fat), Summen `kcal/protein/carbs/fat`, `photoId?`, `source` (ai/manual/food/template) |
| `photos` | `id` 🔑, `kind` 🔎 (meal/progress), `date` 🔎, `createdAt` 🔎 | `blob` (≤1600 px JPEG), `thumb` (≈360 px), `width`, `height`, `pose?` (vorne/seite/hinten/sonstiges), `weight?`, `note?` |
| `weights` | `date` 🔑 | `kg`, `note?`, `createdAt` |
| `measures` | `date` 🔑 | `values` { bauch, taille, brust, huefte, hals, armL, armR, beinL, beinR } in cm |
| `steps` | `id` 🔑 (`datum|quelle`), `date` 🔎, `source` 🔎 | `count`, `updatedAt`; Quellen: manual, healthconnect, import, sensor |
| `templates` | `id` 🔑, `name` 🔎, `lastUsed` 🔎 | `items[]`, Summen, `uses` |
| `settings` | `key` 🔑 | `profile`, `ai`, `lastStepImport` |

**Regeln:** Datum immer `JJJJ-MM-TT` in lokaler Zeit. Gewicht kg (1 Nachkommastelle), Maße cm, Energie kcal, Makros g.
**Schritte pro Tag:** Handeintrag gewinnt, sonst Maximum aller Quellen.
**Schema ändern:** nie `version(1)` bearbeiten, sondern `version(2).stores({...}).upgrade(...)` anhängen.
