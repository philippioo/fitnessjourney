import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { useProfile } from '../../db/settings';
import { weightOn } from '../../db/repo';
import { dayEnergy, effectiveSteps, macroTargets, mealTotals, projection, trend } from '../../domain/calc';
import { addDays, diffDays, fmt, iso, lastNDays, weekday } from '../../domain/dates';
import { Bars } from '../../ui/LineChart';
import { LineChart } from '../../ui/LineChart';
import { Bar, Icon, Ring, de, sign } from '../../ui/common';
import { Macro } from '../food/FoodView';
import { verdict } from '../progress/WeightPanel';
import type { LiveSteps } from '../steps/useLiveSteps';

export function Dashboard({ go, onPhoto, onWeight, live }: { go: (t: 'food' | 'progress' | 'steps') => void; onPhoto: () => void; onWeight: () => void; live: LiveSteps }) {
  const p = useProfile();
  const today = iso();
  const week = lastNDays(7);
  const meals = useLiveQuery(() => db.meals.where('date').between(week[0], today, true, true).toArray(), []) ?? [];
  const steps = useLiveQuery(() => db.steps.where('date').between(week[0], today, true, true).toArray(), []) ?? [];
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), []) ?? [];
  const weight = useLiveQuery(() => weightOn(), [weights.length]) ?? p?.startWeight ?? 0;
  if (!p) return null;

  const stepsOf = (d: string) => effectiveSteps(steps.filter(s => s.date === d)).count;
  const todaySteps = Math.max(stepsOf(today), live.running ? live.today : 0);
  const e = dayEnergy(p, weight, todaySteps);
  const goal = macroTargets(p, e.target);
  const eaten = mealTotals(meals.filter(m => m.date === today));
  const left = goal.kcal - eaten.kcal;
  const balance = eaten.kcal - e.burn; // negativ = Defizit

  // Woche: Durchschnitt nur über Tage mit Einträgen (leere Tage zählen nicht als 0 kcal)
  const kcalDays = week.map(d => mealTotals(meals.filter(m => m.date === d)).kcal);
  const logged = kcalDays.filter(k => k > 0);
  const avgKcal = logged.length ? Math.round(logged.reduce((a, b) => a + b) / logged.length) : 0;
  const tr = trend(weights);
  const lastW = tr[tr.length - 1];
  const proj = projection(weights, p.goalWeight, p.goalDate, today);
  const daysLeft = diffDays(p.goalDate, today);
  const weighedToday = weights.some(w => w.date === today);
  const spark = tr.filter(t => t.date >= addDays(today, -30));

  return (
    <>
      <div className="quick">
        <button className="btn" onClick={onPhoto}><Icon name="camera" />Mahlzeit</button>
        <button className="btn" onClick={onWeight}><Icon name="scale" />{weighedToday ? 'Gewogen ✓' : 'Gewicht'}</button>
        <button className="btn" onClick={() => go('steps')}><Icon name="steps" />{de(todaySteps)}</button>
      </div>

      <button className="card" style={{ textAlign: 'left', cursor: 'pointer', color: 'inherit' }} onClick={() => go('food')}>
        <div className="ringwrap">
          <Ring value={eaten.kcal} max={goal.kcal}><div className="v">{de(Math.abs(left))}</div><div className="l">{left >= 0 ? 'kcal übrig' : 'kcal drüber'}</div></Ring>
          <div className="macros">
            <Macro label="Eiweiß" v={eaten.protein} max={goal.protein} color="var(--protein)" />
            <Macro label="Kohlenhydrate" v={eaten.carbs} max={goal.carbs} color="var(--carbs)" />
            <Macro label="Fett" v={eaten.fat} max={goal.fat} color="var(--fat)" />
          </div>
        </div>
      </button>

      <div className="card">
        <h2>Energiebilanz heute</h2>
        <div className="grid3">
          <div className="stat"><div className="l">Verbrauch</div><div className="v">{de(e.burn)}</div><div className="s">davon Schritte {de(e.steps)}</div></div>
          <div className="stat"><div className="l">Gegessen</div><div className="v">{de(eaten.kcal)}</div><div className="s">Ziel {de(goal.kcal)}</div></div>
          <div className="stat"><div className="l">{balance <= 0 ? 'Defizit' : 'Überschuss'}</div><div className={'v ' + (balance <= 0 ? 'good' : 'bad')}>{de(Math.abs(balance))}</div><div className="s">kcal bisher</div></div>
        </div>
        <div className="hint" style={{ marginTop: 10 }}>Schritte heute: {de(todaySteps)} / {de(p.stepGoal)}</div>
        <div style={{ marginTop: 6 }}><Bar value={todaySteps} max={p.stepGoal} color="var(--accent)" overIsBad={false} /></div>
      </div>

      <button className="card" style={{ textAlign: 'left', cursor: 'pointer', color: 'inherit' }} onClick={() => go('progress')}>
        <h2>Gewicht <span className="muted" style={{ fontWeight: 400, fontSize: 13 }}>noch {daysLeft > 0 ? `${daysLeft} Tage bis ${p.goalLabel}` : 'Ziel-Datum erreicht'}</span></h2>
        <div className="grid3">
          <div className="stat"><div className="l">Trend</div><div className="v">{de(lastW?.avg ?? p.startWeight, 1)}</div><div className="s">kg</div></div>
          <div className="stat"><div className="l">Seit Start</div><div className={'v ' + ((lastW?.avg ?? p.startWeight) < p.startWeight ? 'good' : '')}>{sign((lastW?.avg ?? p.startWeight) - p.startWeight)}</div><div className="s">kg</div></div>
          <div className="stat"><div className="l">Bis Ziel</div><div className="v">{de(Math.max(0, (lastW?.avg ?? p.startWeight) - p.goalWeight), 1)}</div><div className="s">kg</div></div>
        </div>
        {spark.length > 1 && <div style={{ marginTop: 8 }}><LineChart points={spark.map(t => ({ date: t.date, v: t.kg }))} smooth={spark.map(t => ({ date: t.date, v: t.avg }))} height={130} /></div>}
        <div className={'note ' + (proj ? verdict(proj, p.goalWeight, p.goalDate, p.goalLabel).cls : '')} style={{ marginTop: 8 }}>
          {proj ? verdict(proj, p.goalWeight, p.goalDate, p.goalLabel).text : `Noch keine Prognose möglich (mind. 4 Wiegungen über 10 Tage). ${weighedToday ? '' : 'Heute schon gewogen?'}`}
        </div>
      </button>

      <div className="card">
        <h2>Diese Woche</h2>
        <Bars data={week.map((d, i) => ({ label: weekday(d), v: kcalDays[i], title: `${fmt(d)}: ${de(kcalDays[i])} kcal` }))} goal={goal.kcal} color="var(--good)" mode="limit" />
        <div className="grid2" style={{ marginTop: 8 }}>
          <div className="stat"><div className="l">Ø gegessen</div><div className={'v ' + (avgKcal && avgKcal > goal.kcal ? 'bad' : '')}>{avgKcal ? de(avgKcal) : '–'}</div><div className="s">kcal an {logged.length} Tagen mit Einträgen</div></div>
          <div className="stat"><div className="l">Ø Schritte</div><div className="v">{de(Math.round(week.map(stepsOf).reduce((a, b) => a + b, 0) / 7))}</div><div className="s">pro Tag</div></div>
        </div>
        {logged.length > 0 && logged.length < 5 && <div className="hint" style={{ marginTop: 8 }}>Nur {logged.length} von 7 Tagen eingetragen – ehrlich gesagt sind gerade die nicht eingetragenen Tage oft die teuren.</div>}
      </div>
    </>
  );
}
