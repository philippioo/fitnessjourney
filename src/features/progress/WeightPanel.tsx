import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../db/schema';
import { useProfile } from '../../db/settings';
import { saveWeight } from '../../db/repo';
import { bmi, projection, trend } from '../../domain/calc';
import { addDays, diffDays, fmt, iso } from '../../domain/dates';
import { LineChart } from '../../ui/LineChart';
import { Icon, de, parseNum, sign } from '../../ui/common';

/** Ehrliche Einordnung des Tempos – ohne Schönreden. */
export function verdict(proj: NonNullable<ReturnType<typeof projection>>, goalKg: number, goalDate: string, goalLabel: string): { cls: string; text: string } {
  const pw = proj.perWeek;
  if (pw > 0.05) return { cls: 'bad', text: `Du nimmst gerade zu (${sign(pw)} kg pro Woche). So erreichst du ${de(goalKg)} kg nicht.` };
  if (pw > -0.15) return { cls: 'bad', text: `Praktisch Stillstand (${sign(pw)} kg pro Woche). Für ${de(goalKg)} kg bis ${goalLabel} bräuchtest du ${de(Math.abs(proj.needPerWeek ?? 0), 2)} kg pro Woche.` };
  if (pw < -1.3) return { cls: 'warn', text: `Sehr schnell (${sign(pw)} kg pro Woche). Am Anfang ist viel Wasser dabei. Bleibt es dauerhaft so schnell, verlierst du auch Muskeln – Eiweiß hoch halten.` };
  if (proj.onTrack) return { cls: 'good', text: `Auf Kurs: ${sign(pw)} kg pro Woche. So erreichst du ${de(goalKg)} kg etwa am ${fmt(proj.reachDate!)} – vor ${goalLabel} (${fmt(goalDate)}).` };
  const late = proj.reachDate ? diffDays(proj.reachDate, goalDate) : null;
  return { cls: 'warn', text: `Zu langsam für dein Ziel: ${sign(pw)} kg pro Woche, nötig wären ${de(Math.abs(proj.needPerWeek ?? 0), 2)} kg.${proj.reachDate ? ` In diesem Tempo erreichst du ${de(goalKg)} kg erst am ${fmt(proj.reachDate)}, ${Math.round((late ?? 0) / 7)} Wochen nach ${goalLabel}.` : ''} Bei ${goalLabel} lägst du bei etwa ${de(proj.atGoalDate ?? 0, 1)} kg.` };
}

export function WeightPanel({ toast }: { toast: (s: string) => void }) {
  const p = useProfile();
  const all = useLiveQuery(() => db.weights.orderBy('date').toArray(), []) ?? [];
  const [date, setDate] = useState(iso());
  const today = all.find(w => w.date === date);
  const [val, setVal] = useState('');
  const [range, setRange] = useState<number>(90); // 0 = bis zum Ziel inkl. Prognose
  const [ask, setAsk] = useState<string | null>(null);
  if (!p) return null;
  const tr = trend(all);
  const last = tr[tr.length - 1];
  const current = last?.avg ?? p.startWeight;
  const lost = p.startWeight - current;
  const toGo = current - p.goalWeight;
  const pct = p.startWeight > p.goalWeight ? Math.min(100, Math.max(0, (lost / (p.startWeight - p.goalWeight)) * 100)) : 0;
  const proj = projection(all, p.goalWeight, p.goalDate, iso());
  const from = range ? addDays(iso(), -range) : p.startDate;
  const shown = tr.filter(t => t.date >= from);
  const projLine = range === 0 && proj && last && proj.perWeek < 0 ? [{ date: last.date, v: proj.current }, { date: p.goalDate, v: proj.atGoalDate ?? proj.current }] : undefined;

  async function save() {
    const kg = parseNum(val);
    if (!(kg > 30 && kg < 400)) { toast('Bitte ein Gewicht in kg eingeben, z. B. 114,6'); return; }
    await saveWeight(date, kg); setVal(''); toast(`${de(kg, 1)} kg gespeichert`);
  }

  return (
    <>
      <div className="card">
        <h2>Gewicht eintragen</h2>
        <div className="grid2">
          <input className="input big" inputMode="decimal" value={val} onChange={e => setVal(e.target.value)} placeholder={today ? de(today.kg, 1) : last ? de(last.kg, 1) : de(p.startWeight, 1)} aria-label="Gewicht in kg" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input className="input" type="date" value={date} max={iso()} onChange={e => setDate(e.target.value)} aria-label="Datum" />
            <button className="btn primary" onClick={save}>Speichern</button>
          </div>
        </div>
        <div className="hint" style={{ marginTop: 8 }}>Am besten morgens nach dem Klo, vor dem Essen. Tageswerte schwanken um 1–2 kg, deshalb zählt der Trend (7-Tage-Schnitt).</div>
      </div>

      <div className="card">
        <div className="grid3">
          <div className="stat"><div className="l">Trend</div><div className="v">{de(current, 1)}</div><div className="s">kg (7-Tage)</div></div>
          <div className="stat"><div className="l">Seit Start</div><div className={'v ' + (lost > 0 ? 'good' : lost < 0 ? 'bad' : '')}>{sign(-lost)}</div><div className="s">kg seit {fmt(p.startDate, false)}</div></div>
          <div className="stat"><div className="l">Bis Ziel</div><div className="v">{de(Math.max(0, toGo), 1)}</div><div className="s">kg bis {de(p.goalWeight)}</div></div>
        </div>
        <div style={{ marginTop: 12 }}><div className="bar" style={{ height: 10 }}><i style={{ width: `${pct}%`, background: 'var(--accent)' }} /></div>
          <div className="hint" style={{ marginTop: 4 }}>{Math.round(pct)} % des Weges · BMI {de(bmi(current, p.heightCm), 1)}</div></div>
      </div>

      <div className="card">
        <h2>Verlauf
          <span className="row" style={{ gap: 4 }}>{[30, 90, 0].map(r => <button key={r} className="btn small" style={{ minHeight: 32, background: range === r ? 'var(--accent)' : undefined, color: range === r ? 'var(--accent-ink)' : undefined }} onClick={() => setRange(r)}>{r === 0 ? 'Ziel' : r + ' T'}</button>)}</span>
        </h2>
        <LineChart points={shown.map(t => ({ date: t.date, v: t.kg }))} smooth={shown.map(t => ({ date: t.date, v: t.avg }))} goal={range === 0 ? p.goalWeight : undefined} projection={projLine} />
        <div className="row hint" style={{ gap: 14, marginTop: 6 }}><span><b className="acc">━</b> Trend</span><span>● Messung</span><span style={{ color: 'var(--warn)' }}>┅ Prognose</span><span className="good">┅ Ziel</span></div>
      </div>

      <div className="card">
        <h2>Prognose</h2>
        {proj ? <div className={'note ' + verdict(proj, p.goalWeight, p.goalDate, p.goalLabel).cls}>{verdict(proj, p.goalWeight, p.goalDate, p.goalLabel).text}</div>
          : <div className="note">Für eine ehrliche Prognose brauche ich mindestens 4 Messungen über 10 Tage. Wieg dich am besten jeden Morgen.</div>}
      </div>

      <div className="card">
        <h2>Einträge</h2>
        {!all.length && <div className="hint">Noch keine.</div>}
        {[...tr].reverse().slice(0, 60).map((w, i, arr) => {
          const prev = arr[i + 1];
          return (
            <div key={w.date} className="between" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
              <span>{fmt(w.date)}</span>
              <span className="row" style={{ gap: 12 }}>
                {prev && <span className={'num ' + (w.kg < prev.kg ? 'good' : w.kg > prev.kg ? 'bad' : 'muted')} style={{ fontSize: 13 }}>{sign(w.kg - prev.kg)}</span>}
                <span className="num">{de(w.kg, 1)} kg</span>
                {ask === w.date
                  ? <button className="btn small dangerfill" onClick={() => db.weights.delete(w.date)}>Löschen</button>
                  : <button className="iconbtn" style={{ width: 38, height: 38 }} aria-label={`Eintrag ${fmt(w.date)} löschen`} onClick={() => setAsk(w.date)}><Icon name="trash" /></button>}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}
