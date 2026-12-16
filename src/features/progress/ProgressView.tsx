import { useState } from 'react';
import { Seg } from '../../ui/common';
import { WeightPanel } from './WeightPanel';
import { MeasuresPanel } from './MeasuresPanel';
import { PhotosPanel } from './PhotosPanel';

export type ProgressTab = 'gewicht' | 'masse' | 'fotos';
export function ProgressView({ initial, toast }: { initial?: ProgressTab; toast: (s: string) => void }) {
  const [tab, setTab] = useState<ProgressTab>(initial ?? 'gewicht');
  return (
    <>
      <Seg label="Bereich" value={tab} onChange={setTab} options={[['gewicht', 'Gewicht'], ['masse', 'Maße'], ['fotos', 'Fotos']]} />
      {tab === 'gewicht' && <WeightPanel toast={toast} />}
      {tab === 'masse' && <MeasuresPanel toast={toast} />}
      {tab === 'fotos' && <PhotosPanel toast={toast} />}
    </>
  );
}
