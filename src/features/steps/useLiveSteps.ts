import { useCallback, useEffect, useRef, useState } from 'react';
import { Pedometer } from '../../lib/pedometer';
import { db } from '../../db/schema';
import { setSteps } from '../../db/repo';
import { iso } from '../../domain/dates';

/**
 * Live-Zähler auf App-Ebene (läuft weiter, wenn du den Tab wechselst).
 * Zählt in die Quelle „sensor“ des heutigen Tages; um Mitternacht beginnt automatisch ein neuer Tag.
 * Optional hält eine Wake-Lock-Sperre den Bildschirm an (Browser zählen nur bei aktivem Bildschirm).
 */
export function useLiveSteps() {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [today, setToday] = useState(0);
  const ped = useRef<Pedometer | null>(null);
  const base = useRef({ date: iso(), offset: 0 });
  const lock = useRef<any>(null);
  const lastSave = useRef(0);

  const onStep = useCallback((total: number) => {
    const d = iso();
    if (d !== base.current.date) { base.current = { date: d, offset: -total }; } // Tageswechsel: neu bei 0
    const count = base.current.offset + total;
    setToday(count);
    if (total - lastSave.current >= 10) { lastSave.current = total; setSteps(d, 'sensor', count); }
  }, []);

  const start = useCallback(async (keepScreenOn: boolean) => {
    setError('');
    try {
      const d = iso();
      const existing = (await db.steps.get(`${d}|sensor`))?.count ?? 0;
      base.current = { date: d, offset: existing };
      lastSave.current = 0;
      setToday(existing);
      const p = new Pedometer(onStep);
      await p.start();
      ped.current = p; setRunning(true);
      if (keepScreenOn && 'wakeLock' in navigator) { try { lock.current = await (navigator as any).wakeLock.request('screen'); } catch { /* egal */ } }
    } catch (e) { setError((e as Error).message || 'Sensor nicht verfügbar'); }
  }, [onStep]);

  const stop = useCallback(async () => {
    const p = ped.current; if (!p) return;
    p.stop(); ped.current = null; setRunning(false);
    await setSteps(base.current.date, 'sensor', base.current.offset + p.steps);
    try { await lock.current?.release(); } catch { /* egal */ }
    lock.current = null;
  }, []);

  useEffect(() => () => { ped.current?.stop(); }, []);
  return { running, today, error, start, stop, supported: Pedometer.supported() };
}
export type LiveSteps = ReturnType<typeof useLiveSteps>;
