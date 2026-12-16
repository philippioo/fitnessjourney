import { db } from './schema';
import type { FoodItem, MeasureEntry, Meal, MealSlot, Photo, StepSource, Template, WeightEntry } from '../domain/types';
import { roundN, sumNutrients } from '../domain/calc';
import { getProfile } from './settings';
import { uid } from '../lib/ids';
import { shrink } from '../lib/image';
import { iso } from '../domain/dates';

/* ---------- Fotos ---------- */
export async function savePhoto(file: Blob, kind: Photo['kind'], date: string, extra: Partial<Photo> = {}): Promise<Photo> {
  const big = await shrink(file, 1600, 0.82);
  const small = await shrink(big.blob, 360, 0.75);
  const p: Photo = { id: uid('p-'), kind, date, blob: big.blob, thumb: small.blob, width: big.width, height: big.height, createdAt: Date.now(), ...extra };
  await db.photos.add(p);
  return p;
}
export async function deletePhoto(id: string) {
  await db.transaction('rw', db.photos, db.meals, async () => {
    await db.photos.delete(id);
    await db.meals.where('date').above('').modify(m => { if (m.photoId === id) delete m.photoId; });
  });
}

/* ---------- Mahlzeiten ---------- */
export interface MealInput { date: string; time: string; slot: MealSlot; name: string; items: FoodItem[]; photoId?: string; source: Meal['source']; note?: string }
export async function saveMeal(i: MealInput, id?: string) {
  const t = roundN(sumNutrients(i.items));
  const name = i.name.trim() || i.items.map(x => x.name).slice(0, 3).join(', ') || 'Mahlzeit';
  const prev = id ? await db.meals.get(id) : undefined;
  const m: Meal = { id: id ?? uid('m-'), ...i, name, ...t, createdAt: prev?.createdAt ?? Date.now() };
  await db.meals.put(m);
  return m;
}
export async function deleteMeal(id: string) {
  const m = await db.meals.get(id);
  await db.meals.delete(id);
  if (m?.photoId) await db.photos.delete(m.photoId);
}

/* ---------- Vorlagen ---------- */
export async function saveTemplate(name: string, items: FoodItem[]) {
  const existing = await db.templates.where('name').equals(name.trim()).first();
  const t: Template = { id: existing?.id ?? uid('v-'), name: name.trim(), items, ...roundN(sumNutrients(items)), uses: existing?.uses ?? 0, lastUsed: Date.now() };
  await db.templates.put(t);
}
export async function markTemplateUsed(id: string) { await db.templates.where('id').equals(id).modify(t => { t.uses++; t.lastUsed = Date.now(); }); }

/* ---------- Gewicht & Maße ---------- */
export async function saveWeight(date: string, kg: number, note?: string) {
  const w: WeightEntry = { date, kg: Math.round(kg * 10) / 10, note, createdAt: Date.now() };
  await db.weights.put(w);
}
export async function saveMeasures(date: string, values: MeasureEntry['values']) {
  const clean = Object.fromEntries(Object.entries(values).filter(([, v]) => typeof v === 'number' && v > 0));
  if (!Object.keys(clean).length) { await db.measures.delete(date); return; }
  await db.measures.put({ date, values: clean, createdAt: Date.now() });
}
/** Aktuelles Gewicht: letzter Eintrag bis zum Datum, sonst Startgewicht. */
export async function weightOn(date = iso()): Promise<number> {
  const w = await db.weights.where('date').belowOrEqual(date).last();
  return w?.kg ?? (await getProfile()).startWeight;
}

/* ---------- Schritte ---------- */
export async function setSteps(date: string, source: StepSource, count: number) {
  const id = `${date}|${source}`;
  if (count <= 0 && source === 'manual') { await db.steps.delete(id); return; }
  await db.steps.put({ id, date, source, count: Math.round(count), updatedAt: Date.now() });
}
/** Mehrere Tage auf einmal (Import). Gibt die Zahl der geänderten Tage zurück. */
export async function bulkSteps(source: StepSource, days: Record<string, number>): Promise<number> {
  const rows = Object.entries(days).filter(([d, c]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && c >= 0)
    .map(([date, count]) => ({ id: `${date}|${source}`, date, source, count: Math.round(count), updatedAt: Date.now() }));
  await db.steps.bulkPut(rows);
  return rows.length;
}
