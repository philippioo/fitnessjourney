import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../db/schema';
import { useProfile } from '../../db/settings';
import { weightOn } from '../../db/repo';
import { dayEnergy, macroTargets, mealTotals, effectiveSteps } from '../../domain/calc';
import { addDays, fmt, iso, weekday } from '../../domain/dates';
import { SLOT_LABEL, type Meal, type MealSlot } from '../../domain/types';
import { Bar, Icon, Ring, Thumb, de, useObjectUrl } from '../../ui/common';
import type { Photo } from '../../domain/types';

export function FoodView({ date, setDate, onEdit, onAdd }: { date: string; setDate: (d: string) => void; onEdit: (m: Meal) => void; onAdd: () => void }) {
  const p = useProfile();
  const meals = useLiveQuery(() => db.meals.where('date').equals(date).sortBy('time'), [date]) ?? [];
  const photos = useLiveQuery(() => db.photos.where('kind').equals('meal').reverse().sortBy('createdAt').then(a => a.slice(0, 18)), []) ?? [];
  const weight = useLiveQuery(() => weightOn(date), [date]) ?? p?.startWeight ?? 0;
  const steps = useLiveQuery(() => db.steps.where('date').equals(date).toArray().then(effectiveSteps), [date])?.count ?? 0;
  const thumbs = useLiveQuery(async () => {
    const ids = meals.map(m => m.photoId).filter(Boolean) as string[];
    const ps = await db.photos.bulkGet(ids);
    return Object.fromEntries(ps.filter(Boolean).map(x => [x!.id, x!.thumb]));
  }, [meals.map(m => m.photoId).join()]) ?? {};
  if (!p) return null;
  const e = dayEnergy(p, weight, steps);
  const goal = macroTargets(p, e.target);
  const t = mealTotals(meals);
  const left = goal.kcal - t.kcal;
  const today = iso();
  const slots = (Object.keys(SLOT_LABEL) as MealSlot[]).filter(s => meals.some(m => m.slot === s));

  return (
    <>
      <div className="daybar">
        <button className="iconbtn" onClick={() => setDate(addDays(date, -1))} aria-label="Vorheriger Tag"><Icon name="left" /></button>
        <div className="d">{date === today ? 'Heute' : date === addDays(today, -1) ? 'Gestern' : `${weekday(date)}, ${fmt(date)}`}</div>
        <button className="iconbtn" disabled={date >= today} onClick={() => setDate(addDays(date, 1))} aria-label="Nächster Tag"><Icon name="right" /></button>
      </div>
      <div className="card">
        <div className="ringwrap">
          <Ring value={t.kcal} max={goal.kcal}>
            <div className="v">{de(Math.abs(left))}</div><div className="l">{left >= 0 ? 'kcal übrig' : 'kcal drüber'}</div>
          </Ring>
          <div className="macros">
            <Macro label="Eiweiß" v={t.protein} max={goal.protein} color="var(--protein)" />
            <Macro label="Kohlenhydrate" v={t.carbs} max={goal.carbs} color="var(--carbs)" />
            <Macro label="Fett" v={t.fat} max={goal.fat} color="var(--fat)" />
          </div>
        </div>
        <div className="hint" style={{ marginTop: 10 }}>Gegessen {de(t.kcal)} von {de(goal.kcal)} kcal</div>
      </div>

      <div className="card">
        <h2>Mahlzeiten <button className="link" onClick={onAdd}>+ Hinzufügen</button></h2>
        {!meals.length && <div className="hint">Noch nichts eingetragen. Tipp unten rechts auf die Kamera.</div>}
        {slots.map(s => (
          <div key={s}>
            <div className="slot">{SLOT_LABEL[s]}</div>
            {meals.filter(m => m.slot === s).map(m => (
              <button key={m.id} className="tap" onClick={() => onEdit(m)}>
                <Thumb blob={m.photoId ? thumbs[m.photoId] : undefined} alt="" />
                <span style={{ minWidth: 0 }}><div className="t1">{m.name}</div><div className="t2">{m.time} · E {de(m.protein)} · K {de(m.carbs)} · F {de(m.fat)}{m.source === 'ai' ? ' · KI' : ''}</div></span>
                <span className="num">{de(m.kcal)}</span>
              </button>
            ))}
          </div>
        ))}
      </div>

      {photos.length > 0 && (
        <div className="card">
          <h2>Foto-Historie</h2>
          <div className="photos">{photos.map(ph => <MealPhoto key={ph.id} ph={ph} onOpen={async () => { const m = await db.meals.filter(x => x.photoId === ph.id).first(); if (m) { setDate(m.date); onEdit(m); } }} />)}</div>
        </div>
      )}
    </>
  );
}

function MealPhoto({ ph, onOpen }: { ph: Photo; onOpen: () => void }) {
  const url = useObjectUrl(ph.thumb);
  return <button onClick={onOpen}>{url && <img src={url} alt={`Mahlzeit vom ${fmt(ph.date)}`} />}<span className="cap">{fmt(ph.date, false)}</span></button>;
}

export function Macro({ label, v, max, color }: { label: string; v: number; max: number; color: string }) {
  return (
    <div className="mrow">
      <div className="between"><span>{label}</span><span className="num muted">{de(v)} / {de(max)} g</span></div>
      <Bar value={v} max={max} color={color} />
    </div>
  );
}
