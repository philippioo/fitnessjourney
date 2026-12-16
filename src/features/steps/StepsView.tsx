import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { db } from '../../db/schema';
import { useProfile } from '../../db/settings';
import { bulkSteps, setSteps, weightOn } from '../../db/repo';
import { effectiveSteps, stepKcal } from '../../domain/calc';
import { addDays, fmt, iso, lastNDays, weekday } from '../../domain/dates';
import { SOURCE_LABEL, type StepEntry } from '../../domain/types';
import { readStepsFile } from '../../lib/stepsImport';
import { Bars } from '../../ui/LineChart';
import { Bar, Icon, Seg, de, parseNum } from '../../ui/common';
import type { LiveSteps } from './useLiveSteps';

export function StepsView({ live, toast }: { live: LiveSteps; toast: (s: string) => void }) {
  const p = useProfile();
  const days30 = lastNDays(30);
  const rows = useLiveQuery(() => db.steps.where('date').between(days30[0], days30[29], true, true).toArray(), []) ?? [];
  const weight = useLiveQuery(() => weightOn(), []) ?? 0;
  const lastImport = useLiveQuery(() => db.settings.get('lastStepImport').then(s => s?.value as { at: number; kind: string; days: number } | undefined), []);
  const [range, setRange] = useState<'7' | '30'>('7');
  const [mDate, setMDate] = useState(iso());
  const [mVal, setMVal] = useState('');
  const [screen, setScreen] = useState(true);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  if (!p) return null;
  const by = (d: string) => effectiveSteps(rows.filter(r => r.date === d));
  const today = by(iso());
  const todayCount = live.running ? Math.max(today.count, live.today) : today.count;
  const days = range === '7' ? lastNDays(7) : days30;
  const vals = days.map(d => (d === iso() ? todayCount : by(d).count));
  const tracked = vals.filter(v => v > 0);
  const avg = tracked.length ? Math.round(tracked.reduce((a, b) => a + b, 0) / tracked.length) : 0;
  const hit = vals.filter(v => v >= p.stepGoal).length;

  async function importFile(f?: File) {
    if (!f) return;
    setBusy(true);
    try {
      const r = await readStepsFile(f);
      const n = await bulkSteps(r.kind === 'healthconnect' ? 'healthconnect' : 'import', r.days);
      await db.settings.put({ key: 'lastStepImport', value: { at: Date.now(), kind: r.kind, days: n } });
      toast(n ? `${n} Tage übernommen (${r.kind === 'healthconnect' ? 'Health Connect' : r.kind.toUpperCase()})` : 'Keine Schritte in der Datei gefunden');
    } catch (e) { toast((e as Error).message || 'Datei konnte nicht gelesen werden'); }
    finally { setBusy(false); }
  }

  return (
    <>
      <div className="card" style={{ textAlign: 'center' }}>
        <div className="hint">Heute</div>
        <div className="live">{de(todayCount)}</div>
        <div className="hint" style={{ marginTop: 4 }}>von {de(p.stepGoal)} Schritten{today.source ? ` · Quelle: ${SOURCE_LABEL[today.source]}` : ''}</div>
        <div style={{ margin: '12px 0 4px' }}><Bar value={todayCount} max={p.stepGoal} color="var(--accent)" overIsBad={false} /></div>
        <div className="hint">≈ {de(stepKcal(todayCount, weight))} kcal zusätzlich verbrannt (Schritte über 3.000)</div>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={{ margin: 0 }}>Live-Zähler {live.running && <span className="pill"><span className="spin" style={{ width: 12, height: 12, borderWidth: 2 }} /> läuft</span>}</h2>
        {!live.supported ? <div className="note">Dieser Browser bietet keinen Bewegungssensor an.</div> : live.running
          ? <button className="btn block" onClick={live.stop}>Stoppen ({de(live.today)} heute)</button>
          : <>
            <label className="check"><input type="checkbox" checked={screen} onChange={e => setScreen(e.target.checked)} /> Bildschirm anlassen (sonst stoppt der Browser das Zählen)</label>
            <button className="btn primary block" onClick={() => live.start(screen)}><Icon name="steps" /> Zählen starten</button>
          </>}
        {live.error && <div className="note bad">{live.error}</div>}
        <div className="hint">Zählt nur, solange die App offen und im Vordergrund ist – gut für einen Spaziergang mit Handy in der Hand oder Hosentasche, nicht für den ganzen Tag.</div>
      </div>

      <div className="card">
        <h2>Verlauf <span style={{ width: 150 }}><Seg label="Zeitraum" value={range} onChange={setRange} options={[['7', '7 Tage'], ['30', '30 Tage']]} /></span></h2>
        <Bars data={days.map((d, i) => ({ label: weekday(d), v: vals[i], title: `${fmt(d)}: ${de(vals[i])}` }))} goal={p.stepGoal} />
        <div className="grid2" style={{ marginTop: 10 }}>
          <div className="stat"><div className="l">Schnitt</div><div className="v">{de(avg)}</div><div className="s">an Tagen mit Daten</div></div>
          <div className="stat"><div className="l">Ziel erreicht</div><div className="v">{hit}/{days.length}</div><div className="s">Tage</div></div>
        </div>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={{ margin: 0 }}>Automatisch übernehmen</h2>
        <input ref={file} type="file" accept=".zip,.db,.csv,.json,.txt,application/zip,text/csv,application/json" hidden onChange={e => { importFile(e.target.files?.[0]); e.target.value = ''; }} />
        <button className="btn primary block" disabled={busy} onClick={() => file.current?.click()}>{busy ? <span className="spin" /> : <Icon name="upload" />} Health-Connect-Export oder CSV/JSON importieren</button>
        {lastImport && <div className="hint">Letzter Import: {new Date(lastImport.at).toLocaleString('de-DE')} · {lastImport.days} Tage</div>}
        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 600, minHeight: 40, display: 'flex', alignItems: 'center' }}>So richtest du den Health-Connect-Export ein</summary>
          <ol className="hint" style={{ paddingLeft: 20, lineHeight: 1.6 }}>
            <li>Android-Einstellungen → <b>Sicherheit & Datenschutz → Datenschutz → Health Connect</b> (oder die Health-Connect-App).</li>
            <li><b>Daten verwalten → Sichern und wiederherstellen → Geplanter Export</b> einschalten.</li>
            <li>Häufigkeit <b>täglich</b> und als Ziel <b>Google Drive</b> wählen.</li>
            <li>Ab dann liegt jeden Tag eine aktuelle <i>Health Connect.zip</i> in Drive. Hier auf Importieren tippen, in der Dateiauswahl „Drive“ wählen, Datei antippen – fertig.</li>
          </ol>
          <div className="hint">Menünamen können je nach Android-Version leicht abweichen. Voraussetzung: Android 16 oder neuer und eine App, die Schritte nach Health Connect schreibt (z. B. die Fitbit-App). Deine Uhr- und Handy-Schritte werden pro Tag nicht doppelt gezählt – die App nimmt die Quelle mit den meisten Schritten.</div>
          <div className="hint" style={{ marginTop: 8 }}><b>CSV:</b> Zeilen wie <code>2027-01-05;8421</code> oder <code>05.01.2027,8421</code>. <b>JSON:</b> <code>[&#123;"date":"2027-01-05","steps":8421&#125;]</code>.</div>
        </details>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={{ margin: 0 }}>Von Hand eintragen</h2>
        <div className="grid2">
          <input className="input" type="date" value={mDate} max={iso()} onChange={e => setMDate(e.target.value)} aria-label="Datum" />
          <input className="input num" inputMode="numeric" value={mVal} onChange={e => setMVal(e.target.value)} placeholder={de(by(mDate).count)} aria-label="Schritte" />
        </div>
        <button className="btn" onClick={async () => { const n = parseNum(mVal.replace(/\./g, '')); if (!(n >= 0)) return; await setSteps(mDate, 'manual', n); setMVal(''); toast(n ? 'Schritte gespeichert (überschreibt andere Quellen für diesen Tag)' : 'Handeintrag entfernt'); }}>Speichern</button>
        <div className="hint">Ein Handeintrag hat Vorrang. Mit 0 speichern entfernt ihn wieder.</div>
        <SourceList rows={rows.filter(r => r.date >= addDays(iso(), -6))} />
      </div>
    </>
  );
}

function SourceList({ rows }: { rows: StepEntry[] }) {
  if (!rows.length) return null;
  const sorted = [...rows].sort((a, b) => b.date.localeCompare(a.date) || a.source.localeCompare(b.source));
  return (
    <details><summary style={{ cursor: 'pointer', minHeight: 36 }} className="hint">Rohdaten der letzten 7 Tage</summary>
      <table className="t"><tbody>{sorted.map(r => <tr key={r.id}><td>{fmt(r.date, false)}</td><td className="muted">{SOURCE_LABEL[r.source]}</td><td className="num">{de(r.count)}</td></tr>)}</tbody></table>
    </details>
  );
}
