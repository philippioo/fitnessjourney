import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { db } from '../../db/schema';
import { deletePhoto, savePhoto, weightOn } from '../../db/repo';
import { diffDays, fmt, iso } from '../../domain/dates';
import type { Photo } from '../../domain/types';
import { Icon, Seg, de, sign, useObjectUrl } from '../../ui/common';

type Pose = NonNullable<Photo['pose']>;
const POSES: Array<[Pose, string]> = [['vorne', 'Vorne'], ['seite', 'Seite'], ['hinten', 'Hinten'], ['sonstiges', 'Sonstiges']];

export function PhotosPanel({ toast }: { toast: (s: string) => void }) {
  const all = useLiveQuery(() => db.photos.where('kind').equals('progress').sortBy('date'), []) ?? [];
  const [pose, setPose] = useState<Pose>('vorne');
  const [date, setDate] = useState(iso());
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState<[string | null, string | null]>([null, null]);
  const [view, setView] = useState<'slider' | 'side'>('slider');
  const [manage, setManage] = useState(false);
  const cam = useRef<HTMLInputElement>(null), gal = useRef<HTMLInputElement>(null);
  const ofPose = all.filter(p => (p.pose ?? 'sonstiges') === pose);

  // Standard-Vergleich: erstes und neuestes Foto der gewählten Ansicht
  useEffect(() => { setPick(ofPose.length >= 2 ? [ofPose[0].id, ofPose[ofPose.length - 1].id] : [null, null]); }, [pose, all.length]);
  const a = all.find(p => p.id === pick[0]), b = all.find(p => p.id === pick[1]);

  async function add(list: FileList | null) {
    const files = list ? Array.from(list) : []; // kopieren: die FileList wird beim Zurücksetzen des Feldes geleert
    if (!files.length) return;
    setBusy(true);
    try {
      const kg = await db.weights.get(date).then(w => w?.kg) ?? await weightOn(date);
      for (const f of files) await savePhoto(f, 'progress', date, { pose, weight: kg });
      toast(`${files.length} Foto(s) gespeichert`);
    } finally { setBusy(false); }
  }
  function choose(id: string) {
    setPick(([x, y]) => (x === id ? [null, y] : y === id ? [x, null] : !x ? [id, y] : !y ? [x, id] : [y, id]));
  }
  const ordered = a && b && a.date > b.date ? [b, a] : [a, b];

  return (
    <>
      <input ref={cam} type="file" accept="image/*" capture="user" hidden onChange={e => { add(e.target.files); e.target.value = ''; }} />
      <input ref={gal} type="file" accept="image/*" multiple hidden onChange={e => { add(e.target.files); e.target.value = ''; }} />
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={{ margin: 0 }}>Fortschrittsfoto</h2>
        <Seg label="Ansicht" value={pose} onChange={setPose} options={POSES} />
        <input className="input" type="date" value={date} max={iso()} onChange={e => setDate(e.target.value)} aria-label="Datum" />
        <div className="grid2">
          <button className="btn primary" disabled={busy} onClick={() => cam.current?.click()}><Icon name="camera" /> Aufnehmen</button>
          <button className="btn" disabled={busy} onClick={() => gal.current?.click()}><Icon name="image" /> Aus Galerie</button>
        </div>
        <div className="hint">Vergleichbar wird es nur mit gleichem Ort, Licht (Tageslicht, morgens), Abstand und gleicher Hose. Das Gewicht des Tages wird automatisch dazu gespeichert.</div>
      </div>

      {ordered[0] && ordered[1] ? (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 style={{ margin: 0 }}>Vorher / Nachher</h2>
          <Seg label="Darstellung" value={view} onChange={setView} options={[['slider', 'Schieberegler'], ['side', 'Nebeneinander']]} />
          {view === 'slider' ? <Slider before={ordered[0]} after={ordered[1]} /> : <Side before={ordered[0]} after={ordered[1]} />}
          <CompareStats a={ordered[0]} b={ordered[1]} />
        </div>
      ) : <div className="note">Für den Vergleich brauchst du mindestens zwei Fotos derselben Ansicht. Tipp unten zwei Fotos an, um sie zu vergleichen.</div>}

      {ofPose.length > 0 && (
        <div className="card">
          <h2>Alle Fotos „{POSES.find(p => p[0] === pose)?.[1]}“ <button className="link" onClick={() => setManage(m => !m)}>{manage ? 'Fertig' : 'Verwalten'}</button></h2>
          <div className="photos">{[...ofPose].reverse().map(p => <PhotoTile key={p.id} p={p} sel={pick.includes(p.id)} manage={manage} onTap={() => choose(p.id)} onDelete={async () => { await deletePhoto(p.id); toast('Foto gelöscht'); }} />)}</div>
        </div>
      )}
    </>
  );
}

function PhotoTile({ p, sel, manage, onTap, onDelete }: { p: Photo; sel: boolean; manage: boolean; onTap: () => void; onDelete: () => void }) {
  const url = useObjectUrl(p.thumb);
  const [ask, setAsk] = useState(false);
  return (
    <button className={sel ? 'sel' : ''} onClick={() => (manage ? (ask ? onDelete() : setAsk(true)) : onTap())} aria-label={`Foto vom ${fmt(p.date)}`}>
      {url && <img src={url} alt="" />}
      <span className="cap">{manage ? (ask ? 'Nochmal tippen = löschen' : 'Tippen zum Löschen') : `${fmt(p.date, false)}${p.weight ? ` · ${de(p.weight, 1)} kg` : ''}`}</span>
    </button>
  );
}

function Slider({ before, after }: { before: Photo; after: Photo }) {
  const ua = useObjectUrl(before.blob), ub = useObjectUrl(after.blob);
  const [cut, setCut] = useState(50);
  const ref = useRef<HTMLDivElement>(null);
  const move = (x: number) => { const r = ref.current!.getBoundingClientRect(); setCut(Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100))); };
  return (
    <div ref={ref} className="compare" style={{ ['--cut' as any]: `${cut}%` }}
      onPointerDown={e => { (e.target as Element).setPointerCapture?.(e.pointerId); move(e.clientX); }}
      onPointerMove={e => { if (e.buttons) move(e.clientX); }}
      role="slider" aria-label="Vorher-Nachher-Regler" aria-valuenow={Math.round(cut)} tabIndex={0}
      onKeyDown={e => { if (e.key === 'ArrowLeft') setCut(c => Math.max(0, c - 5)); if (e.key === 'ArrowRight') setCut(c => Math.min(100, c + 5)); }}>
      {ua && <img src={ua} alt="Vorher" />}
      {ub && <img className="top" src={ub} alt="Nachher" />}
      <div className="handle" />
      <span className="lab" style={{ left: 10 }}>{fmt(before.date)}</span>
      <span className="lab" style={{ right: 10 }}>{fmt(after.date)}</span>
    </div>
  );
}
function Side({ before, after }: { before: Photo; after: Photo }) {
  const ua = useObjectUrl(before.blob), ub = useObjectUrl(after.blob);
  return <div className="side"><figure>{ua && <img src={ua} alt="Vorher" />}<figcaption>{fmt(before.date)}</figcaption></figure><figure>{ub && <img src={ub} alt="Nachher" />}<figcaption>{fmt(after.date)}</figcaption></figure></div>;
}
function CompareStats({ a, b }: { a: Photo; b: Photo }) {
  const days = diffDays(b.date, a.date);
  const dk = a.weight && b.weight ? b.weight - a.weight : null;
  return <div className="row hint" style={{ justifyContent: 'space-between' }}><span>{days} Tage dazwischen</span>{dk !== null && <span className={dk < 0 ? 'good' : dk > 0 ? 'bad' : ''}>{sign(dk)} kg ({de(a.weight!, 1)} → {de(b.weight!, 1)})</span>}</div>;
}
