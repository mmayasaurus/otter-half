// "Join in": my own size for a Twin, one line of explanation for the other two (spec 3.5).
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, Sheet } from '@/core/ui';
import { COPY, MODES } from '../content/copy';
import { template } from '../content/templates';
import type { Growing } from '../logic/useGarden';
import { PerDay, TinyField } from './TinyFields';
import type { Tending } from './useTending';

export function JoinSheet({ g, tending, onClose }: { g: Growing | undefined; tending: Tending; onClose(): void }): ReactNode {
  const [tiny, setTiny] = useState('');
  const [perDay, setPerDay] = useState(1);
  const id = g?.item.id;
  useEffect(() => { setTiny(''); setPerDay(1); }, [id]);
  if (!g) return null;
  const twin = g.live.mode === 'parallel';
  const join = async (): Promise<void> => {
    if (await tending.join(g.item, twin ? { tiny, perDay } : undefined)) onClose();
  };
  return (
    <Sheet open onClose={onClose} title={`${g.item.icon} ${g.item.title}`} description={MODES[g.live.mode].joinLine} tone="cove"
      footer={<Button block loading={tending.busy === id} onClick={() => void join()}>{COPY.joinIn}</Button>}>
      {twin && (
        <div className="flex flex-col gap-4 pb-2">
          <h3 className="text-lg">{COPY.yourSize}</h3>
          <TinyField label={COPY.myTiny} value={tiny} onChange={setTiny} ideas={template(g.live.templateId)} />
          <PerDay value={perDay} onChange={setPerDay} />
        </div>
      )}
    </Sheet>
  );
}
