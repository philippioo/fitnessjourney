import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../../db/schema';
import { saveMeasures } from '../../db/repo';
import { fmt, iso } from '../../domain/dates';
import { MEASURES, type MeasureKey } from '../../domain/types';
import { LineChart } from '../../ui/LineChart';
import { de, parseNum, sign } from '../../ui/common';

export function MeasuresPanel({ toast }: { toast: (s: string) => void }) {
  const all = useLiveQuery(() => db.measures.orderBy('date').toArray(), []) ?? [];
  const [date, setDate] = useState(iso());
  const [vals, setVals] = useState<Record<string, string>>({});
  const [focus, setFocus] = useState<MeasureKey>('bauch');
  const entry = all.find(m => m.date === date);
  const lastBefore = [...all].reverse().find(m => m.date < date);
  useEffect(() => { setVals(Object.fromEntries(Object.entries(entry?.values ?? {}).map(([k, v]) => [k, de(v as number, 1)]))); }, [date, entry?.createdAt]);

  const first = all[0], latest = all[all.length - 1];
  const firstOf = (k: MeasureKey) => all.find(m => m.values[k] !== undefined)?.values[k];
  const latestOf = (k: MeasureKey) => [...all].reverse().find(m => m.values[k] !== undefined)?.values[k];

  async function save() {
    const values: Record<string, number> = {};
    for (const [k, v] of Object.entries(vals)) { const n = parseNum(v); if (n > 0) values[k] = Math.round(n * 10) / 10; }
    if (!Object.keys(values).length) { toast('Mindestens ein Maß eintragen'); return; }
    await saveMeasures(date, values); toast('Maße gespeichert');
  }

  return (
    <>
      <div className="card">
        <h2>Maße eintragen (cm)</h2>
        <input className="input" type="date" value={date} max={iso()} onChange={e => setDate(e.target.value)} aria-label="Datum" style={{ marginBottom: 10 }} />
        <div className="grid2">
          {MEASURES.map(([k, l]) => (
            <label key={k} className="field">{l}
              <input className="input num" inputMode="decimal" value={vals[k] ?? ''} placeholder={lastBefore?.values[k] !== undefined ? de(lastBefore.values[k]!, 1) : '–'} onChange={e => setVals(v => ({ ...v, [k]: e.target.value }))} />
            </label>
          ))}
        </div>
        <button className="btn primary block" style={{ marginTop: 12 }} onClick={save}>Speichern</button>
        <div className="hint" style={{ marginTop: 8 }}>Immer gleich messen: morgens, Maßband waagerecht, nicht einziehen. Bauch auf Nabelhöhe ist der wichtigste Wert – er zeigt Fettverlust oft früher als die Waage.</div>
      </div>

      {all.length > 0 && (
        <div className="card">
          <h2>Vergleich</h2>
          <table className="t">
            <thead><tr><th>Maß</th><th>{first ? fmt(first.date, false) : ''}</th><th>{latest ? fmt(latest.date, false) : ''}</th><th>Δ</th></tr></thead>
            <tbody>
              {MEASURES.map(([k, l]) => {
                const a = firstOf(k), b = latestOf(k);
                if (a === undefined && b === undefined) return null;
                const d = a !== undefined && b !== undefined ? b - a : 0;
                return <tr key={k} onClick={() => setFocus(k)} style={{ cursor: 'pointer', background: focus === k ? 'var(--surface2)' : undefined }}>
                  <td>{l}</td><td className="num">{a !== undefined ? de(a, 1) : '–'}</td><td className="num">{b !== undefined ? de(b, 1) : '–'}</td>
                  <td className={'num ' + (d < 0 ? 'good' : d > 0 ? 'bad' : 'muted')}>{d ? sign(d) : '±0'}</td>
                </tr>;
              })}
            </tbody>
          </table>
          <div className="hint" style={{ margin: '12px 0 6px' }}>Verlauf: {MEASURES.find(m => m[0] === focus)?.[1]} (Zeile antippen zum Wechseln)</div>
          <LineChart unit="cm" points={all.filter(m => m.values[focus] !== undefined).map(m => ({ date: m.date, v: m.values[focus]! }))} height={160} />
        </div>
      )}
    </>
  );
}
