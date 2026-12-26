// Who answers now (spec section 4.5). The whole row is one button that passes the flame along; it never blocks the cards.
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Avatar } from '@/core/ui';
import { flameLine, listenHint } from '../copy';
import { firstFor, flameStep, otherOf } from '../session';
import type { SessionDoc } from '../session';
import { capital, useCouple } from '../useCouple';
import type { Couple } from '../useCouple';
import { LooseFlame } from './Lantern';

/** The name said for a member; when unpaired the other one has no name to say. */
export function nameFor(id: string | null, c: Couple): string {
  return id === c.me.id ? c.me.name : c.partnerName;
}

/** Whose turn, and what the row says about it. */
export function flameWords(s: Pick<SessionDoc, 'sid' | 'firstUp' | 'flame'>, i: number, c: Couple): { n: 0 | 1 | 2; first: string; line: string; at: 'left' | 'middle' | 'right' } {
  const n = flameStep(s, i);
  const partnerId = c.partner?.id ?? null;
  const firstId = firstFor(s, i, c.me.id, partnerId);
  const nowId = n === 1 && firstId !== null ? otherOf(firstId, c.me.id, partnerId) : n === 1 ? c.me.id : firstId;
  return {
    n, first: nameFor(firstId, c), line: capital(flameLine(s.sid, i, n, nameFor(nowId, c))),
    at: n === 2 ? 'middle' : nowId === c.me.id ? 'left' : 'right',
  };
}

export function FlameRow({ s, i, hints, onPass }: {
  s: Pick<SessionDoc, 'sid' | 'firstUp' | 'flame'>; i: number; hints: boolean;
  /** Leave it out for a row that only shows. */
  onPass?(from: 0 | 1 | 2): void;
}): ReactElement {
  const c = useCouple();
  const { n, line, at } = flameWords(s, i, c);
  const [flicker, setFlicker] = useState(0);
  const last = useRef(at);
  useEffect(() => {
    if (last.current === at) return;
    last.current = at;
    if (!onPass) return;                                       // the overlay is silent
    sfx.play('whoosh', { volume: 0.4 });
    haptics.tap();
  }, [at, onPass]);

  const body = (
    <>
      <span className="dk-spot" data-at={at} data-flicker={flicker > 0} key="spot">
        <span className="dk-spot__arc block" key={`${at}${flicker}`}><LooseFlame /></span>
      </span>
      <span className="dk-face" data-on={at !== 'right'}><Avatar member={c.me} size={56} decorative mood={at === 'left' ? 'excited' : 'happy'} /></span>
      <span className="min-w-0 text-balance text-base font-semibold leading-snug text-ink [overflow-wrap:anywhere]">{line}</span>
      <span className="dk-face" data-on={at !== 'left'}><Avatar member={c.partner} size={56} decorative mood={at === 'right' ? 'excited' : 'happy'} /></span>
    </>
  );
  return (
    <div className="flex flex-col gap-1">
      {onPass ? (
        <button type="button" className="dk-flamerow" aria-label={n === 2 ? line : `${line} Pass the flame on.`}
          onClick={() => (n === 2 ? setFlicker((k) => k + 1) : onPass(n))}>{body}</button>
      ) : <div className="dk-flamerow" style={{ cursor: 'default' }}>{body}</div>}
      {hints && n === 0 && <p className="px-4 text-center text-sm text-ink-2 text-pretty">{listenHint(s.sid, i)}</p>}
    </div>
  );
}
