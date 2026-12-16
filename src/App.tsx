import { useCallback, useEffect, useRef, useState } from 'react';
import { iso } from './domain/dates';
import type { Meal } from './domain/types';
import { Icon } from './ui/common';
import { Dashboard } from './features/dashboard/Dashboard';
import { FoodView } from './features/food/FoodView';
import { MealSheet, type AddMode } from './features/food/MealSheet';
import { ProgressView, type ProgressTab } from './features/progress/ProgressView';
import { StepsView } from './features/steps/StepsView';
import { useLiveSteps } from './features/steps/useLiveSteps';
import { SettingsView } from './features/settings/SettingsView';
import { useProfile } from './db/settings';

type Tab = 'home' | 'food' | 'progress' | 'steps' | 'more';
const TABS: Array<[Tab, string, string]> = [['home', 'Heute', 'home'], ['food', 'Ernährung', 'food'], ['progress', 'Fortschritt', 'chart'], ['steps', 'Schritte', 'steps'], ['more', 'Mehr', 'gear']];
const TITLES: Record<Tab, string> = { home: 'Heute', food: 'Ernährung', progress: 'Fortschritt', steps: 'Schritte', more: 'Einstellungen' };

export function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [foodDate, setFoodDate] = useState(iso());
  const [sheet, setSheet] = useState<{ meal?: Meal; mode?: AddMode } | null>(null);
  const [progTab, setProgTab] = useState<ProgressTab>('gewicht');
  const [progKey, setProgKey] = useState(0);
  const [msg, setMsg] = useState('');
  const timer = useRef<number>();
  const live = useLiveSteps();
  const p = useProfile();
  const toast = useCallback((s: string) => { setMsg(s); clearTimeout(timer.current); timer.current = window.setTimeout(() => setMsg(''), 3200); }, []);

  useEffect(() => {
    navigator.storage?.persist?.().catch(() => {});
    // Verknüpfungen vom App-Icon (lange drücken): ?neu=foto / ?neu=gewicht
    const q = new URLSearchParams(location.search).get('neu');
    if (q === 'foto') setSheet({ mode: 'photo' });
    if (q === 'gewicht') { setTab('progress'); setProgTab('gewicht'); }
    if (q) history.replaceState(null, '', location.pathname);
  }, []);

  const go = (t: Tab) => { setTab(t); window.scrollTo(0, 0); };
  const greeting = (() => { const h = new Date().getHours(); return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'; })();

  return (
    <>
      <main className="shell">
        <div className="head">
          <div><h1>{TITLES[tab]}</h1>{tab === 'home' && <div className="sub">{greeting} · {new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</div>}</div>
          {live.running && <button className="pill" onClick={() => go('steps')} style={{ border: 0 }}>● {live.today.toLocaleString('de-DE')} Schritte</button>}
        </div>
        {tab === 'home' && <Dashboard live={live} go={t => go(t)} onPhoto={() => setSheet({ mode: 'photo' })} onWeight={() => { setProgTab('gewicht'); setProgKey(k => k + 1); go('progress'); }} />}
        {tab === 'food' && <FoodView date={foodDate} setDate={setFoodDate} onEdit={m => setSheet({ meal: m })} onAdd={() => setSheet({ mode: 'photo' })} />}
        {tab === 'progress' && <ProgressView key={progKey} initial={progTab} toast={toast} />}
        {tab === 'steps' && <StepsView live={live} toast={toast} />}
        {tab === 'more' && <SettingsView toast={toast} />}
        {tab === 'home' && p && p.startDate === '2026-12-16' && <div className="hint" style={{ textAlign: 'center' }}>Startwerte vorbelegt (180 cm, 116 kg → 99 kg bis 10.07.2027). Unter „Mehr“ anpassen.</div>}
      </main>
      {(tab === 'home' || tab === 'food') && !sheet && (
        <button className="fab" aria-label="Mahlzeit hinzufügen" onClick={() => setSheet({ mode: 'photo' })}><Icon name="camera" /></button>
      )}
      <nav className="nav" aria-label="Bereiche">
        {TABS.map(([k, l, ic]) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}><Icon name={ic} /><span>{l}</span></button>)}
      </nav>
      {sheet && <MealSheet meal={sheet.meal} mode={sheet.mode} date={tab === 'food' ? foodDate : iso()} onClose={() => setSheet(null)} toast={toast} />}
      {msg && <div className="toast" role="status">{msg}</div>}
    </>
  );
}
