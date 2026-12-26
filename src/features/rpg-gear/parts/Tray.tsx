// "New in the bag": what waits to be opened.
import { useEffect, useState } from 'react';
import { Button, Card, cx, Sheet } from '@/core/ui';
import { sfx, useReducedMotion } from '@/core/fx';
import { ItemCard } from '@/kits/rpg-ui';
import { firstTry } from '../actions';
import { COPY, say } from '../copy';
import { useGear, useHold } from '../gear-context';
import { viewItem, viewMaterial } from '../logic/adapt';
import type { Entry } from '../logic/bag';
import { GainChips, Heading, PaperScrap } from './bits';
import { ParcelArt, paperOf } from './Parcel';
import { lookOf, UnwrapDialog, withoutNote } from './UnwrapDialog';

const WOBBLE_MS = 4000;
const OPEN_ALL_FROM = 4;

function OpenAll({ entries, onClose }: { entries: Entry[] | null; onClose(): void }) {
  const g = useGear();
  const [kept, setKept] = useState<Entry[]>([]);
  const [was, setWas] = useState<Entry[] | null>(null);
  if (entries !== was) { setWas(entries); if (entries) setKept(entries); }
  useHold(entries !== null);
  return (
    <Sheet open={entries !== null} onClose={onClose} title={COPY.allTitle} tone="adventure" footer={<Button block onClick={onClose}>{COPY.allDone}</Button>}>
      <ul className="flex flex-col gap-3 pb-2" data-testid="all-open">
        {kept.map((e) => {
          if (e.k === 'bundle') {
            const { delivery: d } = e;
            return (
              <li key={e.key} className="flex flex-col gap-2 rounded-card bg-surface-2 p-3 text-center font-semibold">
                {say(COPY.bundleLine, { giver: g.heroName(d.from), n: d.n, material: viewMaterial(d.materialId, g.c).said })}
                <GainChips mats={{ [d.materialId]: d.n }} c={g.c} />
              </li>
            );
          }
          const v = viewItem(e.item, g.c);
          return (
            <li key={e.key} className="flex flex-col gap-1.5">
              <ItemCard compact item={withoutNote(e.item)} base={v.base} />
              {e.k === 'gift' && e.item.note && e.item.giftedBy && <PaperScrap giver={g.name(e.item.giftedBy)}>{e.item.note}</PaperScrap>}
              {e.k === 'gift' && !e.item.note && e.item.giftedBy && <p className="px-1 text-sm text-ink-2">{say(COPY.giftFrom, { giver: g.name(e.item.giftedBy) })}</p>}
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

export function Tray() {
  const g = useGear();
  const { tray } = g;
  const reduced = useReducedMotion();
  const [current, setCurrent] = useState<Entry | null>(null);
  const [all, setAll] = useState<Entry[] | null>(null);
  const [turn, setTurn] = useState(0);
  const waiting = tray.length > 0;
  useEffect(() => {
    if (!waiting || reduced) return;
    const timer = setInterval(() => setTurn((n) => n + 1), WOBBLE_MS);
    return () => clearInterval(timer);
  }, [waiting, reduced]);

  // one that drops in while I am looking says so, softly
  const [arrivals, setArrivals] = useState<{ known: Set<string> | null; fresh: Set<string> }>({ known: null, fresh: new Set() });
  const keys = tray.map((e) => e.key).join('|');
  useEffect(() => {
    if (!g.marksReady) return;
    const now = new Set(keys ? keys.split('|') : []);
    setArrivals(({ known }) => ({ known: new Set([...(known ?? []), ...now]), fresh: new Set(known ? [...now].filter((k) => !known.has(k)) : []) }));
  }, [keys, g.marksReady]);
  const landed = arrivals.fresh.size > 0 && current === null && all === null;
  useEffect(() => { if (landed) sfx.play('pop', { volume: 0.6 }); }, [landed, arrivals]);

  const openAll = (): void => {
    setAll(tray);
    g.markSeen(tray.flatMap((e) => (e.k === 'bundle' ? [] : [e.item.uid])));
    for (const e of tray) if (e.k === 'bundle') g.dropBundle(e.delivery.id);
    sfx.play('success');
    firstTry();
  };

  return (
    <>
      {waiting && (
        <Card tone="shell" className="flex flex-col gap-1.5" data-testid="tray">
          <Heading side={tray.length >= OPEN_ALL_FROM && <Button size="sm" variant="ghost" onClick={openAll}>{COPY.openAll}</Button>}>{COPY.newTitle}</Heading>
          <ul className="gear-drops">
            {tray.map((e, i) => {
              const from = e.k === 'bundle' ? e.delivery.from : e.k === 'gift' ? e.item.giftedBy! : e.item.foundBy;
              const giver = g.heroName(from);
              const wobbles = !reduced && turn > 0 && turn % tray.length === i;
              return (
                <li key={e.key} className={cx(!reduced && arrivals.fresh.has(e.key) && 'gear-a-arrive')}>
                  <button
                    type="button" className="gear-drop" data-kind={e.k} onClick={() => setCurrent(e)}
                    aria-label={say(e.k === 'gift' ? COPY.parcelGift : e.k === 'bundle' ? COPY.parcelBundle : COPY.parcelFound, { giver })}
                  >
                    <span key={wobbles ? turn : 'still'} className={cx(wobbles && 'gear-a-wobble')}><ParcelArt paper={paperOf(e.k, lookOf(from, g))} size={72} /></span>
                    <span className="gear-drop__tag" aria-hidden="true">{say(COPY.noteFrom, { giver })}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <UnwrapDialog first={current} onClose={() => setCurrent(null)} />
      <OpenAll entries={all} onClose={() => setAll(null)} />
    </>
  );
}
