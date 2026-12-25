// Up to three parcels, bobbing (spec 3.6, 8).
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, useReducedMotion } from '@/core/fx';
import { useMembers } from '@/core/sdk';
import { cx } from '@/core/ui';
import { useGoodsReady, usePocket } from '../store/hooks';
import { giftKey } from '../store/gifts';
import { goods } from '../store/live';
import { S } from '../strings';
import type { Gift, PocketTrayProps } from '../types';
import { GiftReveal } from './GiftReveal';
import { Parcel } from './Parcel';

export function PocketTray({ onOpen, emptyHint = false, compact = false, className }: PocketTrayProps): ReactNode {
  const gifts = usePocket();
  const members = useMembers();
  const reduced = useReducedMotion();
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const [revealing, setRevealing] = useState<string | null>(null);
  const ready = useGoodsReady();

  const ids = gifts.map((g) => g.id).join();
  useEffect(() => {
    if (!ready) return;
    const now = ids ? ids.split(',') : [];
    const before = seen.current;
    const added = now.filter((id) => !before?.has(id));
    seen.current = new Set([...(before ?? []), ...now]);
    for (const id of added) goods.deps.clearNotice(giftKey(id)).catch((e: unknown) => goods.deps.report('gift notice', e));
    // what was there when the tray appeared is not news
    if (before && added.length) {
      setFresh(new Set(added));
      haptics.tap();
    }
  }, [ids, ready]);

  const open = (g: Gift): void => { if (onOpen) onOpen(g); else setRevealing(g.id); };
  const size = compact ? 40 : 64;
  return (
    <div className={cx(gifts.length === 0 && !emptyHint && 'contents', className)}>
      <span className="sr-only" role="status">{fresh.size > 0 && gifts.some((g) => fresh.has(g.id)) ? S.pocket.arrived : ''}</span>
      {gifts.length === 0 ? (emptyHint && <p className="py-2 text-center text-sm text-ink-2">{S.pocket.empty}</p>) : (
        <ul aria-label={S.pocket.label} className={cx('m-0 flex list-none justify-center p-0', compact ? 'gap-1' : 'gap-3')}>
          {gifts.map((g, i) => (
            <li key={g.id}>
              <button type="button" onClick={() => open(g)}
                aria-label={S.pocket.parcel(members.find((m) => m.id === g.from)?.name ?? S.partner)}
                className="flex min-h-12 min-w-12 items-center justify-center rounded-control transition-transform ease-squish active:scale-95 focus-visible:outline-3 focus-visible:outline-tone">
                <span className={cx('inline-flex', !reduced && (fresh.has(g.id) ? 'gk-arrive' : 'gk-bob-slow'))}
                  style={{ animationDelay: fresh.has(g.id) ? '0s' : `${-1.2 * i}s` }}
                  onAnimationEnd={() => setFresh((f) => new Set([...f].filter((x) => x !== g.id)))}>
                  <Parcel wrap={g.wrap} size={size} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!onOpen && revealing && <GiftReveal giftId={revealing} open onClose={() => setRevealing(null)} />}
    </div>
  );
}
