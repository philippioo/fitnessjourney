import { db } from '../db/schema';
import { blobToBase64, base64ToBlob } from './image';
import { iso } from '../domain/dates';

/**
 * Backup als eine JSON-Datei, Fotos als Base64 eingebettet.
 * Der API-Schlüssel wird NICHT mitgesichert (Sicherheit).
 */
export const APP = 'fitnessjourney';

export async function buildBackup(includePhotos = true): Promise<Blob> {
  const [meals, weights, measures, steps, templates, settings, photos] = await Promise.all([
    db.meals.toArray(), db.weights.toArray(), db.measures.toArray(), db.steps.toArray(), db.templates.toArray(), db.settings.toArray(),
    includePhotos ? db.photos.toArray() : Promise.resolve([])
  ]);
  const ph = await Promise.all(photos.map(async p => ({ ...p, blob: await blobToBase64(p.blob), thumb: await blobToBase64(p.thumb) })));
  const cleanSettings = settings.map(s => (s.key === 'ai' ? { key: 'ai', value: { ...(s.value as object), apiKey: '' } } : s)).filter(s => s.key !== 'sensorToday');
  const data = { app: APP, format: 'backup', version: 1, exportedAt: new Date().toISOString(), meals, weights, measures, steps, templates, settings: cleanSettings, photos: ph };
  return new Blob([JSON.stringify(data)], { type: 'application/json' });
}
export const backupName = () => `fitness-backup-${iso()}.json`;

export interface RestoreResult { meals: number; weights: number; measures: number; steps: number; photos: number }

/** mode „merge“: nur Fehlendes ergänzen. mode „replace“: alles auf diesem Gerät ersetzen. */
export async function restoreBackup(file: File, mode: 'merge' | 'replace'): Promise<RestoreResult> {
  const j = JSON.parse(await file.text());
  if (j?.app !== APP || j?.format !== 'backup') throw new Error('Das ist kein Backup dieser App.');
  const photos = await Promise.all((j.photos ?? []).map(async (p: any) => ({ ...p, blob: await base64ToBlob(p.blob), thumb: await base64ToBlob(p.thumb) })));
  const tables = [db.meals, db.weights, db.measures, db.steps, db.templates, db.settings, db.photos];
  const res: RestoreResult = { meals: 0, weights: 0, measures: 0, steps: 0, photos: 0 };
  await db.transaction('rw', tables, async () => {
    if (mode === 'replace') {
      const ai = await db.settings.get('ai');
      await Promise.all(tables.map(t => t.clear()));
      if (ai) await db.settings.put(ai); // eigenen API-Schlüssel behalten
    }
    const put = async <T>(table: any, rows: T[], key: keyof RestoreResult | null) => {
      for (const r of rows ?? []) {
        const k = table.schema.primKey.keyPath as string;
        if (mode === 'merge' && (await table.get((r as any)[k]))) continue;
        await table.put(r); if (key) res[key]++;
      }
    };
    await put(db.meals, j.meals, 'meals'); await put(db.weights, j.weights, 'weights'); await put(db.measures, j.measures, 'measures');
    await put(db.steps, j.steps, 'steps'); await put(db.templates, j.templates, null); await put(db.photos, photos, 'photos');
    await put(db.settings, (j.settings ?? []).filter((s: any) => s.key !== 'ai'), null);
  });
  return res;
}
