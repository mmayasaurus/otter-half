// One keepsake up close: what it is, who made it, whose heart it has, and the way back to its game (spec 3.3).
import { useEffect, useRef, useState } from 'react';
import { floatText, haptics } from '@/core/fx';
import { useMe, usePartner } from '@/core/sdk';
import { Avatar, Button, Sheet, cx } from '@/core/ui';
import { gameTitle, useAvailableGames } from '@/kits/party-play-kit';
import { openLink } from '../links';
import type { KeepsakeLike } from '../model/types';
import { celebratePair, type Hearts } from '../store/hearts';
import { COMMON, SHELF } from '../strings';
import { HeartShape, dayWord, useMotion } from './common';
import { KeepsakePreview, kindRowOf } from './KeepsakePreview';

function Heart({ k, hearts }: { k: KeepsakeLike; hearts: Hearts }) {
  const motion = useMotion();
  const button = useRef<HTMLButtonElement>(null);
  const [beat, setBeat] = useState(0);
  const state = hearts.of(k.id);
  const first = useRef(true);
  useEffect(() => { // fills live when the other phone hearts it, too
    if (first.current) first.current = false;
    else setBeat((n) => n + 1);
  }, [state.count]);
  const tap = () => {
    haptics.tap();
    if (hearts.toggle(k)) celebratePair(button.current);
    else if (!state.mine) floatText('♥', button.current);
  };
  return (
    <button ref={button} type="button" aria-pressed={state.mine} aria-label={state.mine ? SHELF.heartOff : SHELF.heartOn} onClick={tap} data-hearts={state.count}
      className={cx('relative grid size-14 flex-none place-items-center rounded-pill border-2', state.mine ? 'border-accent bg-accent-soft' : 'border-line-strong bg-surface')}>
      <span key={beat} className={cx('flex', beat > 0 && motion('sb-squash'))}><HeartShape count={state.count} size={28} /></span>
      {state.count > 0 && <span aria-hidden="true" className="nums absolute -right-1 -top-1 grid size-6 place-items-center rounded-pill bg-ink text-xs font-extrabold text-bg">{state.count}</span>}
    </button>
  );
}

export function KeepsakeSheet({ keepsake: k, hearts, open, onClose }: { keepsake: KeepsakeLike | null; hearts: Hearts; open: boolean; onClose: () => void }) {
  const me = useMe();
  const partner = usePartner();
  const games = useAvailableGames();
  const last = useRef(k);
  useEffect(() => { if (k) last.current = k; }, [k]);
  const shown = k ?? last.current; // keeps its content while it slides away
  if (!shown) return null;
  const kind = kindRowOf(shown);
  const makers = [me, partner].filter((m) => m !== null && shown.by.includes(m.id));
  const here = games.some((g) => g.id === shown.moduleId);
  const theirs = hearts.of(shown.id).theirs;
  return (
    <Sheet open={open} onClose={onClose} title={shown.title}
      footer={here
        ? <Button block onClick={() => openLink(shown.link)}>{SHELF.openIn(gameTitle(shown.moduleId))}</Button>
        : <p className="py-2 text-center text-sm text-ink-2">{SHELF.notHere}</p>}>
      <div data-keepsake-sheet={shown.id} className="flex flex-col items-center gap-4">
        <KeepsakePreview keepsake={shown} large />
        <div className="flex w-full items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-bold text-ink"><span aria-hidden="true">{kind.glyph} </span>{kind.noun}</p>
            <p className="text-sm text-ink-2">{SHELF.made(dayWord(shown.createdAt))}</p>
            {makers.length > 0 && (
              <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-ink-2">
                {SHELF.madeBy}
                <span className="flex items-center gap-1">{makers.map((m) => <Avatar key={m!.id} member={m!} size={24} decorative />)}</span>
                <span className="font-bold text-ink">{makers.length === 2 ? SHELF.madeByBoth : makers[0]!.name}</span>
              </p>
            )}
          </div>
          <Heart key={shown.id} k={shown} hearts={hearts} />
        </div>
        <p className="min-h-5 w-full text-sm text-ink-2" aria-live="polite">{theirs ? SHELF.hearted(partner?.name ?? COMMON.partnerFallback) : ''}</p>
      </div>
    </Sheet>
  );
}
