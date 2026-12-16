/** Alle Gewichte in kg, Maße in cm, Energie in kcal, Makros in Gramm. Datum immer JJJJ-MM-TT (lokale Zeit). */

export type MealSlot = 'fruehstueck' | 'mittag' | 'abend' | 'snack';
export const SLOT_LABEL: Record<MealSlot, string> = { fruehstueck: 'Frühstück', mittag: 'Mittag', abend: 'Abend', snack: 'Snack' };

export interface Nutrients { kcal: number; protein: number; carbs: number; fat: number }

export interface FoodItem extends Nutrients {
  name: string;
  grams?: number;
}

export interface Meal extends Nutrients {
  id: string;
  date: string;
  time: string; // HH:MM
  slot: MealSlot;
  name: string;
  items: FoodItem[];
  photoId?: string;
  source: 'ai' | 'manual' | 'food' | 'template';
  note?: string;
  createdAt: number;
}

export interface Photo {
  id: string;
  kind: 'meal' | 'progress';
  date: string;
  blob: Blob; // verkleinert (max. 1600 px)
  thumb: Blob; // ca. 360 px
  width: number;
  height: number;
  pose?: 'vorne' | 'seite' | 'hinten' | 'sonstiges';
  weight?: number;
  note?: string;
  createdAt: number;
}

export interface WeightEntry { date: string; kg: number; note?: string; createdAt: number }

export const MEASURES = [
  ['bauch', 'Bauch (Nabel)'], ['taille', 'Taille'], ['brust', 'Brust'], ['huefte', 'Hüfte'], ['hals', 'Hals'],
  ['armL', 'Oberarm links'], ['armR', 'Oberarm rechts'], ['beinL', 'Oberschenkel links'], ['beinR', 'Oberschenkel rechts']
] as const;
export type MeasureKey = (typeof MEASURES)[number][0];
export interface MeasureEntry { date: string; values: Partial<Record<MeasureKey, number>>; createdAt: number }

export type StepSource = 'manual' | 'healthconnect' | 'import' | 'sensor';
export const SOURCE_LABEL: Record<StepSource, string> = { manual: 'von Hand', healthconnect: 'Health Connect', import: 'Import', sensor: 'Live-Zähler' };
export interface StepEntry { id: string; date: string; source: StepSource; count: number; updatedAt: number }

export interface Template extends Nutrients { id: string; name: string; items: FoodItem[]; uses: number; lastUsed: number }

export interface Profile {
  sex: 'm' | 'w';
  birthYear: number;
  heightCm: number;
  startWeight: number;
  startDate: string;
  goalWeight: number;
  goalDate: string;
  goalLabel: string;
  activity: number; // Faktor ohne Schritte, Bürojob = 1,2
  deficit: number; // kcal pro Tag
  kcalOverride?: number; // feste Kalorienvorgabe statt Berechnung
  proteinPerKgGoal: number; // g Eiweiß je kg Zielgewicht
  fatPct: number; // Anteil Fett an den Kalorien
  stepGoal: number;
}

export interface AiSettings {
  provider: 'anthropic' | 'openai' | 'off';
  apiKey: string;
  model: string;
  baseUrl: string; // nur für OpenAI-kompatibel
}

export const DEFAULT_PROFILE: Profile = {
  sex: 'm', birthYear: 1998, heightCm: 180, startWeight: 116, startDate: '2026-12-16', goalWeight: 99, goalDate: '2027-07-10',
  goalLabel: 'Hochzeit', activity: 1.2, deficit: 600, proteinPerKgGoal: 1.6, fatPct: 0.3, stepGoal: 8000
};
export const DEFAULT_AI: AiSettings = { provider: 'off', apiKey: '', model: 'claude-haiku-5-5', baseUrl: 'https://api.openai.com/v1' };
