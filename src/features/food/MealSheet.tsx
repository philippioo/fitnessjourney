import { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { deleteMeal, saveMeal, savePhoto, saveTemplate, markTemplateUsed } from '../../db/repo';
import { useAi } from '../../db/settings';
import { analyzeMeal, AiError } from '../../lib/ai';
import { FOODS, itemFrom, searchFoods, type Food } from '../../domain/foods';
import { mealTotals } from '../../domain/calc';
import { iso, nowTime } from '../../domain/dates';
import { SLOT_LABEL, type FoodItem, type Meal, type MealSlot } from '../../domain/types';
import { Icon, Seg, Sheet, de, parseNum, useObjectUrl } from '../../ui/common';

export type AddMode = 'photo' | 'food' | 'template' | 'quick';

function slotForTime(t: string): MealSlot {
  const h = Number(t.slice(0, 2));
  return h < 10 ? 'fruehstueck' : h < 15 ? 'mittag' : h >= 17 ? 'abend' : 'snack';
}

export function MealSheet({ meal, date, mode: initialMode, onClose, toast }: { meal?: Meal; date: string; mode?: AddMode; onClose: () => void; toast: (s: string) => void }) {
  const ai = useAi();
  const existingPhoto = useLiveQuery(() => (meal?.photoId ? db.photos.get(meal.photoId) : undefined), [meal?.photoId]);
  const [mode, setMode] = useState<AddMode>(initialMode ?? (meal ? 'quick' : 'photo'));
  const [time] = useState(meal?.time ?? nowTime());
  const [d, setD] = useState(meal?.date ?? date);
  const [slot, setSlot] = useState<MealSlot>(meal?.slot ?? slotForTime(time));
  const [name, setName] = useState(meal?.name ?? '');
  const [items, setItems] = useState<FoodItem[]>(meal?.items ?? []);
  const [photo, setPhoto] = useState<Blob | undefined>();
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [aiNote, setAiNote] = useState('');
  const [asTemplate, setAsTemplate] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [source, setSource] = useState<Meal['source']>(meal?.source ?? 'manual');
  const cam = useRef<HTMLInputElement>(null), gal = useRef<HTMLInputElement>(null);
  const shownPhoto = photo ?? existingPhoto?.blob;
  const photoUrl = useObjectUrl(shownPhoto);
  const totals = mealTotals(items);
  const aiReady = !!ai && ai.provider !== 'off' && !!ai.apiKey;

  async function runAi(blob: Blob) {
    if (!ai) return;
    setBusy(true); setErr(''); setHint('');
    try {
      const r = await analyzeMeal(blob, ai, aiNote);
      setItems(r.items); if (!name) setName(r.title); setSource('ai');
      setHint(`Sicherheit: ${r.confidence}. ${r.hint}`.trim());
    } catch (e) {
      setErr(e instanceof AiError ? e.message : 'Analyse fehlgeschlagen. Netz prüfen oder von Hand eintragen.');
    } finally { setBusy(false); }
  }

  async function onPhoto(f?: File) {
    if (!f) return;
    setPhoto(f);
    if (aiReady) await runAi(f);
    else setMode('food');
  }

  async function save() {
    if (!items.length) { setErr('Noch nichts eingetragen.'); return; }
    let photoId = meal?.photoId;
    if (photo) {
      if (photoId) await db.photos.delete(photoId);
      photoId = (await savePhoto(photo, 'meal', d)).id;
    }
    const m = await saveMeal({ date: d, time, slot, name, items, photoId, source, note: undefined }, meal?.id);
    if (asTemplate) await saveTemplate(m.name, items);
    toast(`${m.name}: ${de(m.kcal)} kcal gespeichert`);
    onClose();
  }

  return (
    <Sheet title={meal ? 'Mahlzeit bearbeiten' : 'Mahlzeit hinzufügen'} onClose={onClose}>
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={e => onPhoto(e.target.files?.[0])} />
      <input ref={gal} type="file" accept="image/*" hidden onChange={e => onPhoto(e.target.files?.[0])} />

      {photoUrl ? (
        <div style={{ position: 'relative' }}>
          <img src={photoUrl} alt="Foto der Mahlzeit" style={{ width: '100%', maxHeight: 260, objectFit: 'cover', borderRadius: 16, display: 'block' }} />
          {busy && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'rgba(0,0,0,.55)', borderRadius: 16 }}><div className="row"><div className="spin" /> KI schätzt …</div></div>}
        </div>
      ) : (
        <div className="grid2">
          <button className="btn primary" style={{ minHeight: 64 }} onClick={() => cam.current?.click()}><Icon name="camera" /> Foto aufnehmen</button>
          <button className="btn" style={{ minHeight: 64 }} onClick={() => gal.current?.click()}><Icon name="image" /> Aus Galerie</button>
        </div>
      )}
      {photoUrl && (
        <div className="row">
          <button className="btn small" onClick={() => cam.current?.click()}>Neues Foto</button>
          {aiReady && <button className="btn small" disabled={busy} onClick={() => shownPhoto && runAi(shownPhoto)}><Icon name="spark" /> {items.length ? 'Neu schätzen' : 'Mit KI schätzen'}</button>}
        </div>
      )}
      {photoUrl && aiReady && <input className="input" value={aiNote} onChange={e => setAiNote(e.target.value)} placeholder="Hinweis für die KI (optional), z. B. „halbe Portion“" aria-label="Hinweis für die KI" />}
      {!aiReady && !meal && <div className="note">Ohne KI-Schlüssel wird das Foto nur gespeichert. Die Werte trägst du unten über Lebensmittel, Vorlagen oder schnell von Hand ein. Den Schlüssel hinterlegst du unter <b>Mehr → KI</b>.</div>}
      {hint && <div className="note warn">{hint} Bitte kurz prüfen und Mengen anpassen.</div>}
      {err && <div className="note bad" role="alert">{err}</div>}

      <Seg label="Eintragen über" value={mode} onChange={setMode} options={[['food', 'Lebensmittel'], ['template', 'Vorlagen'], ['quick', 'Schnell']]} />
      {mode === 'food' && <FoodPicker onAdd={i => { setItems(x => [...x, i]); if (source !== 'ai') setSource('food'); }} />}
      {mode === 'template' && <TemplatePicker onPick={t => { setItems(x => [...x, ...t.items]); if (!name) setName(t.name); setSource('template'); markTemplateUsed(t.id); }} />}
      {mode === 'quick' && <QuickAdd onAdd={i => setItems(x => [...x, i])} />}

      <div className="card" style={{ padding: 12 }}>
        <div className="between"><b>Diese Mahlzeit</b><span className="num acc">{de(totals.kcal)} kcal</span></div>
        <div className="hint" style={{ marginTop: 2 }}>Eiweiß {de(totals.protein)} g · Kohlenhydrate {de(totals.carbs)} g · Fett {de(totals.fat)} g</div>
        <ItemsEditor items={items} onChange={setItems} />
      </div>

      <label className="field">Name<input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="z. B. Bolognese" /></label>
      <Seg label="Mahlzeit" value={slot} onChange={setSlot} options={(Object.keys(SLOT_LABEL) as MealSlot[]).map(k => [k, SLOT_LABEL[k]])} />
      <label className="field">Datum<input className="input" type="date" value={d} max={iso()} onChange={e => setD(e.target.value)} /></label>
      <label className="check"><input type="checkbox" checked={asTemplate} onChange={e => setAsTemplate(e.target.checked)} /> Als Vorlage speichern (für das nächste Mal)</label>
      <button className="btn primary block" disabled={busy || !items.length} onClick={save}>Speichern</button>
      {meal && (confirmDel
        ? <div className="grid2"><button className="btn dangerfill" onClick={async () => { await deleteMeal(meal.id); toast('Mahlzeit gelöscht'); onClose(); }}>Wirklich löschen</button><button className="btn" onClick={() => setConfirmDel(false)}>Abbrechen</button></div>
        : <button className="btn danger block" onClick={() => setConfirmDel(true)}><Icon name="trash" /> Mahlzeit löschen</button>)}
    </Sheet>
  );
}

function ItemsEditor({ items, onChange }: { items: FoodItem[]; onChange: (i: FoodItem[]) => void }) {
  if (!items.length) return <div className="hint" style={{ marginTop: 8 }}>Noch keine Lebensmittel.</div>;
  const set = (i: number, patch: Partial<FoodItem>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <div className="items" style={{ marginTop: 6 }}>
      {items.map((it, i) => (
        <div className="it" key={i}>
          <input className="input" value={it.name} onChange={e => set(i, { name: e.target.value })} aria-label="Lebensmittel" />
          <input className="input num" inputMode="decimal" value={String(it.kcal)} onChange={e => set(i, { kcal: Math.max(0, Math.round(parseNum(e.target.value) || 0)) })} aria-label="kcal" />
          <button className="iconbtn" style={{ width: 36, height: 40 }} onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Entfernen"><Icon name="x" /></button>
          <div className="mac">
            {(['protein', 'carbs', 'fat'] as const).map(k => (
              <label key={k}>{k === 'protein' ? 'Eiweiß g' : k === 'carbs' ? 'Kohlenh. g' : 'Fett g'}
                <input className="input num" inputMode="decimal" value={String(it[k])} onChange={e => set(i, { [k]: Math.max(0, parseNum(e.target.value) || 0) })} /></label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function FoodPicker({ onAdd }: { onAdd: (i: FoodItem) => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Food | null>(null);
  const [amount, setAmount] = useState('');
  const list = useMemo(() => searchFoods(q).slice(0, 40), [q]);
  const perPortion = !!sel?.portion && sel.portion.grams === 100;
  const [unit, setUnit] = useState<'g' | 'portion'>('g');
  if (sel) {
    const amt = parseNum(amount);
    const preview = amt > 0 ? itemFrom(sel, amt, perPortion ? 'portion' : unit) : null;
    return (
      <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="between"><b>{sel.name}</b><button className="btn small ghost" onClick={() => setSel(null)}>Zurück</button></div>
        {sel.portion && !perPortion && <Seg label="Einheit" value={unit} onChange={setUnit} options={[['g', 'Gramm'], ['portion', sel.portion.label]]} />}
        <input className="input big" inputMode="decimal" autoFocus value={amount} onChange={e => setAmount(e.target.value)} placeholder={perPortion || unit === 'portion' ? '1' : '150'} aria-label="Menge" />
        <div className="hint">{perPortion || unit === 'portion' ? `Anzahl ${sel.portion!.label}` : 'Menge in Gramm'}{preview ? ` → ${preview.kcal} kcal, ${preview.protein} g Eiweiß` : ''}</div>
        <button className="btn primary" disabled={!preview} onClick={() => { if (preview) { onAdd(preview); setSel(null); setAmount(''); setQ(''); } }}>Hinzufügen</button>
      </div>
    );
  }
  return (
    <div>
      <input className="input" value={q} onChange={e => setQ(e.target.value)} placeholder={`Suchen in ${FOODS.length} Lebensmitteln …`} aria-label="Lebensmittel suchen" />
      <div style={{ maxHeight: 240, overflow: 'auto', marginTop: 6 }}>
        {list.map(f => (
          <button key={f.name} className="tap" style={{ gridTemplateColumns: 'minmax(0,1fr) auto', minHeight: 52 }} onClick={() => { setSel(f); setUnit(f.portion ? 'portion' : 'g'); setAmount(f.portion ? '1' : ''); }}>
            <span className="t1">{f.name}</span>
            <span className="t2 num">{f.portion?.grams === 100 ? `${f.kcal} kcal/${f.portion.label}` : `${f.kcal} kcal/100 g`}</span>
          </button>
        ))}
        {!list.length && <div className="hint" style={{ padding: 10 }}>Nichts gefunden. Nutze „Schnell“.</div>}
      </div>
    </div>
  );
}

function TemplatePicker({ onPick }: { onPick: (t: { id: string; name: string; items: FoodItem[] }) => void }) {
  const list = useLiveQuery(() => db.templates.orderBy('lastUsed').reverse().toArray(), []) ?? [];
  const [ask, setAsk] = useState<string | null>(null);
  if (!list.length) return <div className="note">Noch keine Vorlagen. Hake beim Speichern einer Mahlzeit „Als Vorlage speichern“ an, z. B. für deinen Proteinshake oder die Bolognese.</div>;
  return (
    <div style={{ maxHeight: 260, overflow: 'auto' }}>
      {list.map(t => (
        <div key={t.id} className="between" style={{ borderBottom: '1px solid var(--line)' }}>
          <button className="tap" style={{ gridTemplateColumns: 'minmax(0,1fr) auto', borderBottom: 0, flex: 1 }} onClick={() => onPick(t)}>
            <span><div className="t1">{t.name}</div><div className="t2">{t.uses}× benutzt · {de(t.protein)} g Eiweiß</div></span><span className="num acc">{de(t.kcal)}</span>
          </button>
          {ask === t.id
            ? <button className="btn small dangerfill" onClick={() => db.templates.delete(t.id)}>Löschen</button>
            : <button className="iconbtn" style={{ width: 40, height: 40 }} aria-label={`Vorlage ${t.name} löschen`} onClick={() => setAsk(t.id)}><Icon name="trash" /></button>}
        </div>
      ))}
    </div>
  );
}

function QuickAdd({ onAdd }: { onAdd: (i: FoodItem) => void }) {
  const [n, setN] = useState(''); const [k, setK] = useState(''); const [p, setP] = useState(''); const [c, setC] = useState(''); const [f, setF] = useState('');
  const kcal = parseNum(k);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="grid2">
        <input className="input" value={n} onChange={e => setN(e.target.value)} placeholder="Was?" aria-label="Was" />
        <input className="input num" inputMode="decimal" value={k} onChange={e => setK(e.target.value)} placeholder="kcal" aria-label="Kalorien" />
      </div>
      <div className="grid3">
        <input className="input num" inputMode="decimal" value={p} onChange={e => setP(e.target.value)} placeholder="Eiweiß g" aria-label="Eiweiß in Gramm" />
        <input className="input num" inputMode="decimal" value={c} onChange={e => setC(e.target.value)} placeholder="Kohlenh. g" aria-label="Kohlenhydrate in Gramm" />
        <input className="input num" inputMode="decimal" value={f} onChange={e => setF(e.target.value)} placeholder="Fett g" aria-label="Fett in Gramm" />
      </div>
      <button className="btn" disabled={!(kcal >= 0) || k === ''} onClick={() => { onAdd({ name: n.trim() || 'Eintrag', kcal: Math.round(kcal), protein: parseNum(p) || 0, carbs: parseNum(c) || 0, fat: parseNum(f) || 0 }); setN(''); setK(''); setP(''); setC(''); setF(''); }}>Hinzufügen</button>
    </div>
  );
}
