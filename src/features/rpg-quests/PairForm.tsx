// The form with two signature lines, and the 1.6 seconds in which both names tie themselves together.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button } from '@/core/ui';
import { rollInt, rollKey } from '@/kits/rpg-engine';
import { rpgSfx } from '@/kits/rpg-ui';
import { sawPair, stampPair } from './actions';
import { GoalLink } from './JobRow';
import { PAIR_LINES } from './lines';
import { usePace } from './parts';
import { useAct, useSlate } from './context';
import { StampMark } from './Stamp';
import { T, say } from './strings';

const KNOT_AT = 450;
const STAMP_AT = 1000;
const END = 1600;
type Phase = 'rest' | 'write' | 'knot' | 'stamp';

function Signature({ name, on, write }: { name: string; on: boolean; write: boolean }): ReactNode {
  return (
    <div className="min-w-0 flex-1 basis-32">
      <p className={`min-h-8 border-b-2 border-line-strong pb-0.5 font-display text-lg leading-tight wrap-break-word ${on ? 'font-semibold' : 'text-ink-3'}`}>
        <span className={write ? 'slate-chalk inline-block' : undefined} style={write ? { animationDuration: '420ms' } : undefined}>{on ? name : say(T.pairOpen)}</span>
      </p>
      <p className="mt-0.5 text-sm text-ink-2">{say(on ? T.signedBy : T.notSigned, { name })}</p>
    </div>
  );
}

export function PairForm(): ReactNode {
  const slate = useSlate();
  const { pair, pairJob, halves, meId, partnerId, nameOf, online, party, desk, board, saved, campaign, today } = slate;
  const pace = usePace();
  const { busy, act } = useAct();
  const [phase, setPhase] = useState<Phase>('rest');
  const played = useRef<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stop = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; }, []);
  useEffect(() => stop, [stop]);

  const n = pair?.n ?? 0;
  const filed = Boolean(pair?.filed);
  const fresh = filed && saved && board !== undefined && board.pairSeen < n;
  const finish = useCallback((): void => {
    stop();
    setPhase('rest');
    void sawPair(desk, n);
  }, [stop, desk, n]);
  useEffect(() => {
    if (!fresh || played.current === n) return;
    played.current = n;
    if (pace !== 'normal') {
      finish();
      return;
    }
    setPhase('write');
    timers.current = [
      setTimeout(() => { setPhase('knot'); rpgSfx.knot(); }, KNOT_AT),
      setTimeout(() => { setPhase('stamp'); }, STAMP_AT),
      setTimeout(() => { sfx.play('place'); haptics.medium(); celebrate('stars'); }, STAMP_AT + 130),
      setTimeout(finish, END),
    ];
  }, [fresh, n, pace, finish]);

  if (!pair || (!party.partner && !halves.mine && !halves.theirs)) return null;
  if (!pairJob && !filed) return null;
  const both = halves.mine && halves.theirs;
  const partner = partnerId ? nameOf(partnerId) : say(T.tender);
  const playing = phase !== 'rest';
  const inked = filed && (!playing || phase === 'stamp');
  const line = filed ? PAIR_LINES[rollInt(campaign.seed, rollKey('slate', 'pair', n, 'party', 'pick'), PAIR_LINES.length)]! : null;
  return (
    <section aria-label={say(T.pairTitle)} data-testid="pair-form" data-state={filed ? 'filed' : both ? 'ready' : 'open'} className="slate-paper mx-1 px-4 pt-5 pb-4">
      <span className="slate-pin" aria-hidden="true" />
      <p className="text-sm font-semibold text-together">{say(T.pairTitle)}</p>
      {pairJob && <h2 className="font-display text-xl leading-tight font-semibold wrap-break-word">{pairJob.title}</h2>}
      {pairJob && <p className="mt-1 leading-snug text-ink-2">{pairJob.text}</p>}
      <div className="relative mt-3 flex flex-wrap gap-x-4 gap-y-2">
        <Signature name={nameOf(meId)} on={halves.mine} write={false} />
        <Signature name={partner} on={halves.theirs} write={phase === 'write'} />
        {filed && phase !== 'write' && (
          <svg viewBox="0 0 60 24" width={60} height={24} aria-hidden="true" className="absolute top-1.5 left-1/2 -translate-x-1/2 text-together">
            <path d="M2 14c10 0 14-8 24-8s10 12 2 12-6-13 6-13 12 9 24 9" fill="none" stroke="currentColor" strokeWidth={2.500} strokeLinecap="round" pathLength={1} className={playing ? 'slate-draw' : undefined} style={{ '--i': 0 } as CSSProperties} />
          </svg>
        )}
      </div>
      <div className="mt-3 flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2">
        {filed ? (
          <>
            {inked && <StampMark seq={n} lively={playing} size="lg" />}
            <div className="min-w-32 flex-1">
              {inked && <p className="font-semibold leading-snug">{line}</p>}
              {inked && <p className="text-sm text-ink-2">{say(T.pairFiled)}</p>}
            </div>
            {playing && <Button size="sm" variant="ghost" onClick={finish}>{say(T.skip)}</Button>}
          </>
        ) : both ? (
          <>
            <p className="min-w-32 flex-1 font-semibold">{say(T.pairReady)}</p>
            <Button variant="accent" loading={busy !== null} disabled={!online} onClick={() => { void act('pair', () => stampPair(desk, pair, { level: party.level, today, at: now() })); }}>{say(T.pairStamp)}</Button>
          </>
        ) : (
          <div>
            {halves.mine && <p className="leading-snug"><span className="font-semibold">{say(T.pairMine)}</span> {say(T.pairMineMore)}</p>}
            {halves.theirs && <p className="leading-snug font-semibold">{say(T.pairTheirs, { partner })}</p>}
            {!halves.mine && pairJob && <GoalLink job={pairJob} />}
          </div>
        )}
      </div>
    </section>
  );
}
