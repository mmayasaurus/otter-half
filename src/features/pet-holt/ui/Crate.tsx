// A rope-tied crate waiting on the floor, and what was in it (spec 4.10).
import { useState } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { Button, Sheet, toast } from '@/core/ui';
import { ItemArt, getItem } from '@/kits/pet-goods-kit';
import { S, andList } from '../content/strings';
import { useDen } from '../store/den';
import type { CrateKind } from '../store/crates';
import type { ItemId } from '../types';
import { CrateArt } from './RoomArt';

const FAN = [-13, 0, 13];

export type CrateStage = 'shut' | 'busy' | 'open';

/**
 * The room keeps the stage: the den stops offering a crate the moment its opening is written, and the crate has to stay
 * until its contents have been looked at.
 */
export function Crate({ kind, cell, cols, stage, setStage, onArrange }: {
  kind: CrateKind; cell: number; cols: number; stage: CrateStage; setStage(stage: CrateStage): void; onArrange?(): void;
}) {
  const den = useDen();
  const [items, setItems] = useState<ItemId[] | null>(null);
  const label = kind === 'raft' ? S.crate.raft : S.crate.mine;

  const open = async (el: HTMLElement) => {
    if (stage !== 'shut') return;
    if (!den.online) { toast(S.crate.needsSignal, { key: 'pet-holt' }); return; }
    setStage('busy');
    haptics.light();
    try {
      const result = await den.crates.open(kind);
      if (!result.ok) {
        setStage('shut');
        if (result.reason === 'offline') toast(S.crate.needsSignal, { key: 'pet-holt' });
        return;
      }
      setStage('open');
      sfx.play('success');
      celebrate('confetti', { origin: el, count: 24 });
      setItems(result.items);
    } catch (error) {
      console.warn('[pet-holt] the crate did not open', error);
      setStage('shut');
      toast(S.slow, { key: 'pet-holt', tone: 'warn' });
    }
  };
  const close = () => { setItems(null); setStage('shut'); };
  const names = andList((items ?? []).map((id) => getItem(id)?.name ?? ''));

  return (
    <>
      <button
        type="button" className="holt-hit holt-abs" aria-label={`${label}, ${S.crate.open}`} data-crate={kind}
        style={{ width: cell * 1.9, height: Math.max(44, cell * 1.6), zIndex: 96, transform: `translate3d(${(kind === 'raft' ? 7.6 : (cols - 1.9) / 2) * cell}px, ${6.72 * cell - Math.max(44, cell * 1.6)}px, 0)` }}
        onClick={(event) => { event.stopPropagation(); void open(event.currentTarget); }}
      >
        <CrateArt open={stage === 'open'} />
      </button>
      <Sheet
        open={items !== null} onClose={close} title={S.crate.title}
        footer={onArrange
          ? <div className="flex gap-2"><Button variant="ghost" className="shrink-0 whitespace-nowrap" onClick={close}>{S.crate.later}</Button><Button block onClick={() => { close(); onArrange(); }}>{S.crate.arrange}</Button></div>
          : <Button block onClick={close}>{S.crate.later}</Button>}
      >
        <div className="flex flex-col items-center gap-4 pt-3 pb-2 text-center">
          <div className="flex items-end justify-center gap-1">
            {(items ?? []).map((id, i) => (
              <div key={id} className="holt-bubble flex flex-col items-center" style={{ transform: `rotate(${FAN[i] ?? 0}deg) translateY(${i === 1 ? -10 : 4}px)`, animationDelay: `${i * 90}ms`, animationFillMode: 'backwards' }}>
                <span className="rounded-card border border-line bg-surface-2 p-2 shadow-card"><ItemArt itemId={id} size={72} /></span>
              </div>
            ))}
          </div>
          <p className="text-ink">{kind === 'raft' ? S.crate.raftOpened(names) : S.crate.mineOpened(names)}</p>
        </div>
      </Sheet>
    </>
  );
}
