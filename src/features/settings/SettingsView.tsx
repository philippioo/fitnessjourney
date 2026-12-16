import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { saveAi, saveProfile, useAi, useProfile } from '../../db/settings';
import { weightOn } from '../../db/repo';
import { bmr, dayEnergy, macroTargets } from '../../domain/calc';
import type { AiSettings, Profile } from '../../domain/types';
import { buildBackup, backupName, restoreBackup } from '../../lib/backup';
import { shareOrDownload } from '../../lib/download';
import { Seg, de, parseNum } from '../../ui/common';

export function SettingsView({ toast }: { toast: (s: string) => void }) {
  const p = useProfile(), ai = useAi();
  if (!p || !ai) return null;
  return <><ProfileCard p={p} toast={toast} /><AiCard ai={ai} toast={toast} /><DataCard toast={toast} /><About /></>;
}

function ProfileCard({ p, toast }: { p: Profile; toast: (s: string) => void }) {
  const [f, setF] = useState<Record<string, string>>({});
  const weight = useLiveQuery(() => weightOn(), []) ?? p.startWeight;
  useEffect(() => { setF(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? '')]))); }, [p]);
  const num = (k: keyof Profile) => parseNum(f[k] ?? '');
  const draft: Profile = { ...p, sex: (f.sex as Profile['sex']) || p.sex, birthYear: num('birthYear') || p.birthYear, heightCm: num('heightCm') || p.heightCm, startWeight: num('startWeight') || p.startWeight, startDate: f.startDate || p.startDate, goalWeight: num('goalWeight') || p.goalWeight, goalDate: f.goalDate || p.goalDate, goalLabel: f.goalLabel ?? p.goalLabel, activity: num('activity') || p.activity, deficit: num('deficit') >= 0 ? num('deficit') : p.deficit, kcalOverride: num('kcalOverride') > 0 ? num('kcalOverride') : undefined, proteinPerKgGoal: num('proteinPerKgGoal') || p.proteinPerKgGoal, fatPct: p.fatPct, stepGoal: num('stepGoal') || p.stepGoal };
  const e = dayEnergy(draft, weight, 0), m = macroTargets(draft, e.target);
  const set = (k: string) => (ev: { target: { value: string } }) => setF(x => ({ ...x, [k]: ev.target.value }));
  const fld = (k: keyof Profile, label: string, type = 'text', mode: 'decimal' | 'numeric' | undefined = 'decimal') =>
    <label className="field">{label}<input className={'input' + (mode ? ' num' : '')} type={type} inputMode={type === 'text' ? mode : undefined} value={f[k] ?? ''} onChange={set(k)} /></label>;
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 style={{ margin: 0 }}>Profil & Ziele</h2>
      <Seg label="Geschlecht" value={(f.sex as 'm' | 'w') || 'm'} onChange={v => setF(x => ({ ...x, sex: v }))} options={[['m', 'Mann'], ['w', 'Frau']]} />
      <div className="grid2">{fld('birthYear', 'Geburtsjahr', 'text', 'numeric')}{fld('heightCm', 'Größe (cm)', 'text', 'numeric')}</div>
      <div className="grid2">{fld('startWeight', 'Startgewicht (kg)')}{fld('startDate', 'Start am', 'date', undefined)}</div>
      <div className="grid2">{fld('goalWeight', 'Zielgewicht (kg)')}{fld('goalDate', 'Ziel bis', 'date', undefined)}</div>
      {fld('goalLabel', 'Anlass (z. B. Hochzeit)', 'text', undefined)}
      <label className="field">Alltag ohne Sport<select className="input" value={f.activity ?? '1.2'} onChange={set('activity')}>
        <option value="1,2">Bürojob, viel sitzen (1,2)</option><option value="1,375">leicht aktiv (1,375)</option><option value="1,55">viel auf den Beinen (1,55)</option>
      </select></label>
      <div className="grid2">{fld('deficit', 'Defizit (kcal/Tag)', 'text', 'numeric')}{fld('stepGoal', 'Schrittziel', 'text', 'numeric')}</div>
      <div className="grid2">{fld('proteinPerKgGoal', 'Eiweiß g je kg Ziel')}{fld('kcalOverride', 'Feste kcal (optional)', 'text', 'numeric')}</div>
      <div className="note">
        Grundumsatz <b className="num">{de(bmr(draft, weight))}</b> kcal · Alltag <b className="num">{de(e.base)}</b> kcal · <span className="acc">Ziel <b className="num">{de(e.target)}</b> kcal</span><br />
        Eiweiß {m.protein} g · Kohlenhydrate {m.carbs} g · Fett {m.fat} g (berechnet mit {de(weight, 1)} kg)
        {draft.deficit > 1000 && <><br /><span className="bad">Mehr als 1.000 kcal Defizit ist auf Dauer zu viel – Muskelverlust und Heißhunger.</span></>}
      </div>
      <div className="hint">Schritte erhöhen dein Defizit, geben aber kein zusätzliches Essen frei. Das ist bewusst vorsichtig, weil Verbrauchsschätzungen oft zu hoch sind.</div>
      <button className="btn primary block" onClick={async () => { await saveProfile(draft); toast('Profil gespeichert'); }}>Speichern</button>
    </div>
  );
}

function AiCard({ ai, toast }: { ai: AiSettings; toast: (s: string) => void }) {
  const [a, setA] = useState(ai);
  const [show, setShow] = useState(false);
  useEffect(() => setA(ai), [ai]);
  const defaults: Record<AiSettings['provider'], string> = { anthropic: 'claude-haiku-5-5', openai: 'gpt-4o-mini', off: '' };
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 style={{ margin: 0 }}>KI für Foto-Analyse</h2>
      <Seg label="Anbieter" value={a.provider} onChange={v => setA(x => ({ ...x, provider: v, model: x.provider === v ? x.model : defaults[v] }))} options={[['off', 'Aus'], ['anthropic', 'Claude'], ['openai', 'OpenAI']]} />
      {a.provider !== 'off' && <>
        <label className="field">API-Schlüssel
          <div className="row" style={{ flexWrap: 'nowrap' }}><input className="input" type={show ? 'text' : 'password'} autoComplete="off" value={a.apiKey} onChange={e => setA(x => ({ ...x, apiKey: e.target.value }))} placeholder={a.provider === 'anthropic' ? 'sk-ant-…' : 'sk-…'} />
            <button className="btn small" onClick={() => setShow(s => !s)}>{show ? 'Verbergen' : 'Zeigen'}</button></div></label>
        <label className="field">Modell<input className="input" value={a.model} onChange={e => setA(x => ({ ...x, model: e.target.value }))} /></label>
        {a.provider === 'openai' && <label className="field">Adresse (OpenAI-kompatibel)<input className="input" value={a.baseUrl} onChange={e => setA(x => ({ ...x, baseUrl: e.target.value }))} /></label>}
        <div className="note warn">Der Schlüssel bleibt nur auf diesem Gerät und geht direkt an den Anbieter. Er wird nicht ins Backup geschrieben. Setz beim Anbieter ein <b>Ausgabenlimit</b> (z. B. 5 €/Monat). Ein Foto kostet grob 0,1–1 Cent. Schlüssel für Claude gibt es unter console.anthropic.com.</div>
      </>}
      <button className="btn primary block" onClick={async () => { await saveAi(a); toast('KI-Einstellungen gespeichert'); }}>Speichern</button>
    </div>
  );
}

function DataCard({ toast }: { toast: (s: string) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [photos, setPhotos] = useState(true);
  const [busy, setBusy] = useState(false);
  const [usage, setUsage] = useState('');
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    navigator.storage?.estimate?.().then(e => setUsage(`${de((e.usage ?? 0) / 1048576, 1)} MB belegt`)).catch(() => {});
    navigator.storage?.persisted?.().then(setPersisted).catch(() => {});
  }, [busy]);
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 style={{ margin: 0 }}>Daten & Backup</h2>
      <div className="hint">Alles liegt nur auf diesem Handy ({usage || '…'}). {persisted === false ? 'Achtung: Der Browser darf die Daten bei Speichermangel löschen – App installieren und regelmäßig sichern.' : persisted ? 'Dauerhafter Speicher ist aktiv.' : ''}</div>
      <label className="check"><input type="checkbox" checked={photos} onChange={e => setPhotos(e.target.checked)} /> Fotos mitsichern (Datei wird größer)</label>
      <button className="btn primary block" disabled={busy} onClick={async () => { setBusy(true); try { const r = await shareOrDownload(backupName(), await buildBackup(photos)); toast(r === 'shared' ? 'Backup geteilt' : 'Backup heruntergeladen'); } finally { setBusy(false); } }}>Backup sichern (JSON)</button>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={async e => {
        const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
        setBusy(true);
        try { const r = await restoreBackup(f, mode); toast(`Übernommen: ${r.meals} Mahlzeiten, ${r.weights} Gewichte, ${r.measures} Maße, ${r.steps} Schritt-Tage, ${r.photos} Fotos`); }
        catch (err) { toast((err as Error).message); } finally { setBusy(false); }
      }} />
      <Seg label="Wiederherstellen" value={mode} onChange={setMode} options={[['merge', 'Ergänzen'], ['replace', 'Alles ersetzen']]} />
      <button className={'btn block' + (mode === 'replace' ? ' danger' : '')} disabled={busy} onClick={() => file.current?.click()}>Backup einspielen …</button>
      <div className="hint">„Ergänzen“ fügt nur Fehlendes hinzu. „Alles ersetzen“ löscht vorher alle Daten auf diesem Gerät (dein API-Schlüssel bleibt).</div>
    </div>
  );
}

function About() {
  return (
    <div className="card">
      <h2>Über die App</h2>
      <div className="hint">Fitnessjourney · läuft komplett auf deinem Gerät, ohne Konto, ohne Tracking. Kalorienangaben und KI-Schätzungen sind Näherungen – keine medizinische Beratung.</div>
    </div>
  );
}
