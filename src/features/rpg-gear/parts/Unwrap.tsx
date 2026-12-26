// The stage on which a parcel opens: string off, four flaps out, the thing rises and settles. A second tap skips to the end.
import { useCallback, useEffect, useRef, useState } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { ItemIcon } from '@/kits/rpg-art';
import type { ItemView } from '../logic/adapt';
import { ParcelArt } from './Parcel';
import type { Paper } from './Parcel';

export const UNWRAP_MS = 700;
const POP_AT_MS = 500;
const SIZE = 168;

export function Unwrap({ view, paper, tag, action, auto, onStart, onOpened }: {
  view: ItemView; paper: Paper;
  /** What the label on the parcel says. */
  tag: string;
  /** The words on the button that covers it. */
  action: string;
  /** Quick reveals: no ceremony at all. */
  auto?: boolean;
  /** The moment it counts as opened. */
  onStart(): void;
  onOpened(): void;
}) {
  const reduced = useReducedMotion();
  const [opening, setOpening] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const done = useRef(false);
  const latest = useRef({ onStart, onOpened });
  useEffect(() => { latest.current = { onStart, onOpened }; });
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const gift = paper.look === 'gift';
  const finish = useCallback((): void => {
    if (done.current) return;
    done.current = true;
    timers.current.forEach(clearTimeout);
    latest.current.onOpened();
  }, []);
  const start = useCallback((): void => {
    latest.current.onStart();
    if (gift) { sfx.play('success', { delay: 0.35 }); haptics.medium(); } else haptics.light();
    if (reduced || auto) { sfx.play('pop'); finish(); return; }
    setOpening(true);
    sfx.play('whoosh');
    timers.current = [
      setTimeout(() => sfx.play('pop'), POP_AT_MS),
      ...(view.item.rarity >= 2 ? [setTimeout(() => sfx.play('match'), POP_AT_MS + 60)] : []),
      setTimeout(finish, UNWRAP_MS + (view.item.rarity >= 2 ? 320 : 0)),
    ];
  }, [auto, finish, gift, reduced, view.item.rarity]);

  const began = useRef(false);
  useEffect(() => {
    if (!auto || began.current) return;
    began.current = true;
    start();
  }, [auto, start]);

  return (
    <button type="button" className="gear-stage" onClick={opening ? finish : start} data-opening={opening || undefined} data-testid="unwrap">
      <span className="gear-stage__box" style={{ width: SIZE, height: SIZE }}>
        <ParcelArt paper={paper} size={SIZE} open={opening} className={cx(!opening && !reduced && 'gear-a-breathe')} />
        {opening && (
          <span className="gear-stage__thing">
            <ItemIcon baseId={view.item.baseId} art={view.art} rarity={view.item.rarity} plus={view.item.plus} twin={Boolean(view.item.twinOf)} size={92} />
            {view.item.rarity >= 2 && (
              <svg className="gear-stage__frame" viewBox="0 0 32 32" aria-hidden="true">
                <path pathLength={1} d="M7 1.8H25L30.2 7V25L25 30.2H7L1.8 25V7Z" fill="none" stroke="var(--oh-shell)" strokeWidth="1.6" strokeLinejoin="round" />
              </svg>
            )}
          </span>
        )}
      </span>
      <span className="gear-tag">{tag}</span>
      <span className="font-bold text-primary">{action}</span>
    </button>
  );
}
