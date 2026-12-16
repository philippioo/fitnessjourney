import type { Nutrients, Profile, StepEntry, StepSource, WeightEntry } from './types';
import { diffDays, addDays } from './dates';

/** Grundumsatz nach Mifflin-St Jeor. */
export function bmr(p: Profile, weightKg: number, year = new Date().getFullYear()): number {
  const age = year - p.birthYear;
  return Math.round(10 * weightKg + 6.25 * p.heightCm - 5 * age + (p.sex === 'm' ? 5 : -161));
}

/**
 * Zusätzlicher Verbrauch durch Schritte. Der Aktivitätsfaktor (Bürojob 1,2) deckt den Alltag
 * mit rund 3.000 Schritten schon ab, deshalb zählen nur die Schritte darüber.
 * 0,0005 kcal je Schritt und kg Körpergewicht (vorsichtig geschätzt, eher zu wenig als zu viel).
 */
export const BASE_STEPS = 3000;
export function stepKcal(steps: number, weightKg: number): number {
  return Math.round(Math.max(0, steps - BASE_STEPS) * weightKg * 0.0005);
}

export const MIN_KCAL = { m: 1500, w: 1200 };

export interface DayEnergy { bmr: number; base: number; steps: number; burn: number; target: number }

/** Verbrauch und Kalorienziel für einen Tag. */
export function dayEnergy(p: Profile, weightKg: number, steps: number): DayEnergy {
  const b = bmr(p, weightKg);
  const base = Math.round(b * p.activity);
  const s = stepKcal(steps, weightKg);
  const burn = base + s;
  // Ziel: Verbrauch ohne Schritt-Bonus minus Defizit, nie unter einer sicheren Untergrenze (Männer 1.500, Frauen 1.200 kcal).
  // Schritte erhöhen das Defizit, statt mehr Essen freizugeben (ehrlicher, vermeidet Überschätzung).
  const floor = p.sex === 'm' ? MIN_KCAL.m : MIN_KCAL.w;
  const target = p.kcalOverride && p.kcalOverride > 0 ? p.kcalOverride : Math.max(floor, base - p.deficit);
  return { bmr: b, base, steps: s, burn, target };
}

export function macroTargets(p: Profile, kcal: number): Nutrients {
  const protein = Math.round(p.goalWeight * p.proteinPerKgGoal);
  const fat = Math.round((kcal * p.fatPct) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat };
}

export function sumNutrients(list: Nutrients[]): Nutrients {
  return list.reduce((a, m) => ({ kcal: a.kcal + (m.kcal || 0), protein: a.protein + (m.protein || 0), carbs: a.carbs + (m.carbs || 0), fat: a.fat + (m.fat || 0) }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
}
export function roundN(n: Nutrients): Nutrients { return { kcal: Math.round(n.kcal), protein: Math.round(n.protein), carbs: Math.round(n.carbs), fat: Math.round(n.fat) }; }
export const mealTotals = (list: Nutrients[]) => roundN(sumNutrients(list));

/** Effektive Schritte eines Tages: von Hand eingetragen gewinnt, sonst der höchste Wert aller Quellen. */
export function effectiveSteps(entries: StepEntry[]): { count: number; source: StepSource | null } {
  const manual = entries.find(e => e.source === 'manual');
  if (manual) return { count: manual.count, source: 'manual' };
  let best: StepEntry | null = null;
  for (const e of entries) if (!best || e.count > best.count) best = e;
  return best ? { count: best.count, source: best.source } : { count: 0, source: null };
}

/** Gleitender 7-Tage-Durchschnitt (glättet Wasserschwankungen). */
export function trend(weights: WeightEntry[], window = 7): Array<{ date: string; kg: number; avg: number }> {
  const s = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  return s.map(w => {
    const from = addDays(w.date, -(window - 1));
    const win = s.filter(x => x.date >= from && x.date <= w.date);
    return { date: w.date, kg: w.kg, avg: win.reduce((t, x) => t + x.kg, 0) / win.length };
  });
}

/**
 * Tempo in kg/Woche per linearer Regression über die letzten `days` Tage, dazu Prognose für das Ziel.
 * Braucht mindestens 4 Messungen über mindestens 10 Tage, sonst keine Aussage (zu viel Wasser-Rauschen).
 */
export function projection(weights: WeightEntry[], goalKg: number, goalDate: string, today: string, days = 28) {
  const from = addDays(today, -days);
  const pts = weights.filter(w => w.date >= from && w.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  if (pts.length < 4 || diffDays(pts[pts.length - 1].date, pts[0].date) < 10) return null;
  const xs = pts.map(p => diffDays(p.date, pts[0].date)), ys = pts.map(p => p.kg);
  const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  let num = 0, den = 0;
  xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
  const slope = den ? num / den : 0; // kg pro Tag
  const current = my + slope * (xs[n - 1] - mx);
  const perWeek = slope * 7;
  const daysLeft = diffDays(goalDate, today);
  const needPerWeek = daysLeft > 0 ? ((goalKg - current) / daysLeft) * 7 : null;
  let reachDate: string | null = null;
  if (slope < -0.005 && current > goalKg) reachDate = addDays(today, Math.ceil((goalKg - current) / slope));
  const atGoalDate = daysLeft > 0 ? current + slope * daysLeft : null;
  return { perWeek, current, needPerWeek, reachDate, atGoalDate, onTrack: reachDate !== null && reachDate <= goalDate };
}

export function bmi(kg: number, cm: number) { return kg / (cm / 100) ** 2; }
