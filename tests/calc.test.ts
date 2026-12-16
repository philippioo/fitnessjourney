import { describe, expect, it } from 'vitest';
import { bmr, dayEnergy, effectiveSteps, macroTargets, projection, stepKcal, trend } from '../src/domain/calc';
import { DEFAULT_PROFILE, type StepEntry, type WeightEntry } from '../src/domain/types';
import { addDays } from '../src/domain/dates';
import { itemFrom, FOODS } from '../src/domain/foods';

const p = DEFAULT_PROFILE;
describe('Energie', () => {
  it('Grundumsatz nach Mifflin-St Jeor', () => {
    // 10*116 + 6.25*180 - 5*28 + 5 = 1160 + 1125 - 140 + 5 = 2150
    expect(bmr(p, 116, 2026)).toBe(2150);
  });
  it('Schritte zählen erst über 3.000', () => {
    expect(stepKcal(2500, 116)).toBe(0);
    expect(stepKcal(10000, 116)).toBe(406);
  });
  it('Ziel = Alltag − Defizit, nie unter 1.500 kcal; Schritte geben kein Essen frei', () => {
    const e0 = dayEnergy(p, 116, 0), e1 = dayEnergy(p, 116, 12000);
    expect(e0.target).toBe(e1.target);
    expect(e1.burn).toBeGreaterThan(e0.burn);
    expect(e0.target).toBe(e0.base - 600);
    expect(dayEnergy({ ...p, deficit: 2000 }, 116, 0).target).toBe(1500);
    expect(dayEnergy({ ...p, kcalOverride: 2100 }, 116, 0).target).toBe(2100);
  });
  it('Makros: Eiweiß aus Zielgewicht', () => {
    const m = macroTargets(p, 2200);
    expect(m.protein).toBe(Math.round(99 * 1.6));
    expect(m.protein * 4 + m.carbs * 4 + m.fat * 9).toBeGreaterThan(2150);
  });
});

describe('Schritte zusammenführen', () => {
  const e = (source: StepEntry['source'], count: number): StepEntry => ({ id: source, date: '2027-01-01', source, count, updatedAt: 0 });
  it('höchste Quelle gewinnt', () => expect(effectiveSteps([e('sensor', 2000), e('healthconnect', 7400)])).toEqual({ count: 7400, source: 'healthconnect' }));
  it('Handeintrag hat Vorrang', () => expect(effectiveSteps([e('healthconnect', 7400), e('manual', 5000)]).count).toBe(5000));
});

describe('Gewicht: Trend und Prognose', () => {
  const start = '2027-01-01';
  const series = (perWeek: number, days = 28): WeightEntry[] => Array.from({ length: days }, (_, i) => ({ date: addDays(start, i), kg: 116 + (perWeek / 7) * i + (i % 2 ? 0.4 : -0.4), createdAt: 0 }));
  it('7-Tage-Schnitt glättet', () => {
    const t = trend(series(-0.7));
    const last = t[t.length - 1];
    expect(Math.abs(last.avg - (116 - 0.1 * 24))).toBeLessThan(0.3);
  });
  it('erkennt Kurs und Ankunft', () => {
    const today = addDays(start, 27);
    const pr = projection(series(-0.8), 99, '2027-07-10', today)!;
    expect(pr.perWeek).toBeCloseTo(-0.8, 1);
    expect(pr.onTrack).toBe(true);
    const slow = projection(series(-0.3), 99, '2027-07-10', today)!;
    expect(slow.onTrack).toBe(false);
    expect(slow.reachDate! > '2027-07-10').toBe(true);
    expect(slow.atGoalDate!).toBeGreaterThan(105);
  });
  it('zu wenig Daten = keine Prognose', () => expect(projection(series(-1, 3), 99, '2027-07-10', addDays(start, 2))).toBeNull());
});

describe('Lebensmittel', () => {
  it('Gramm und Portion', () => {
    const reis = FOODS.find(f => f.name.startsWith('Reis'))!;
    expect(itemFrom(reis, 200, 'g').kcal).toBe(260);
    const ei = FOODS.find(f => f.name === 'Ei')!;
    expect(itemFrom(ei, 3, 'portion').kcal).toBe(Math.round(155 * 1.8));
    const pizza = FOODS.find(f => f.name === 'Pizza Margherita')!;
    expect(itemFrom(pizza, 1, 'portion').kcal).toBe(850);
  });
});
