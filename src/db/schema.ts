import Dexie, { type Table } from 'dexie';
import type { MeasureEntry, Meal, Photo, StepEntry, Template, WeightEntry } from '../domain/types';

/** Lokale Datenbank (IndexedDB). Fotos liegen als Blobs direkt darin. Schema-Änderungen nur als neue version(n). */
export class FitnessDB extends Dexie {
  meals!: Table<Meal, string>;
  photos!: Table<Photo, string>;
  weights!: Table<WeightEntry, string>;
  measures!: Table<MeasureEntry, string>;
  steps!: Table<StepEntry, string>;
  templates!: Table<Template, string>;
  settings!: Table<{ key: string; value: unknown }, string>;
  constructor() {
    super('fitnessjourney');
    this.version(1).stores({
      meals: 'id, date, createdAt',
      photos: 'id, kind, date, createdAt',
      weights: 'date',
      measures: 'date',
      steps: 'id, date, source',
      templates: 'id, name, lastUsed',
      settings: 'key'
    });
  }
}
export const db = new FitnessDB();
