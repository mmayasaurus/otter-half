// A tale opens: right after my own guess, or when I come back to one my partner guessed (spec 3.10, 8).
import { useEffect, useState } from 'react';
import type { JSX } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useCollection } from '@/core/sdk';
import { Button, Card, cx, toast } from '@/core/ui';
import { giveStamp } from '@/kits/party-play-kit';
import { HostLine, PartnerOtter, StampTray } from '@/kits/party-stage-kit';
import { LOG, MODULE_ID, STORY_LINE_MAX, TAILVIEWS } from '../config';
import { clip, useStoryLine } from '../hooks/useLater';
import { usePair } from '../hooks/usePair';
import type { MyTailView } from '../hooks/useViews';
import { caught } from '../logic/tails';
import type { StampKind, TailView, Tale, Three } from '../logic/types';
import { Rise } from '../parts/motion';
import { FinSwim, Statements, finWord } from '../parts/tales';

/** The tale I just guessed. */
export function GuessedTale(p: { matchId: string; k: number; tale: Tale; view: MyTailView; onNext: () => void }): JSX.Element {
  const { tale, k, view } = p;
  const { me, partner, other } = usePair();
  const reduced = useReducedMotion();
  const addLine = useStoryLine();
  const [busy, setBusy] = useState(false);
  const hit = caught(tale);
  const stake = tale.stake ?? 1;
  const more = view.doc.more?.[k];
  const stamp = view.doc.stamps?.[k];
  const fib = tale.fib ?? 0;

  useEffect(() => {
    sfx.play('flip');
    const id = setTimeout(() => { if (hit) { sfx.play('success'); haptics.success(); } else haptics.light(); }, 500);
    return () => clearTimeout(id);
  }, [hit]);

  const hearMore = async (i: Three): Promise<void> => {
    if (busy || more !== undefined) return;
    setBusy(true);
    const frame = 'Tell me more: “”';
    if (await addLine(`Tell me more: “${clip(tale.s[i], STORY_LINE_MAX - Array.from(frame).length)}”`, partner?.id)) {
      await view.patch({ more: { ...view.doc.more, [k]: i } }).catch((err) => console.warn(LOG, 'more', err));
    }
    setBusy(false);
  };
  const giveIt = async (kind: StampKind): Promise<void> => {
    if (!partner || stamp) return;
    try {
      await giveStamp(partner.id, kind, { moduleId: MODULE_ID, label: tale.s[fib], roundKey: `${p.matchId}.${k}` });
      await view.patch({ stamps: { ...view.doc.stamps, [k]: kind } });
    } catch (err) {
      console.warn(LOG, 'stamp', err);
      toast('The stamp did not land. Try once more.', { tone: 'warn' });
    }
  };
  const caption = hit ? `Caught it. +${finWord(stake)} to you.` : `Swallowed whole. ${finWord(stake)} ${stake === 1 ? 'swims' : 'swim'} to ${other.name}.`;
  return (
    <div className="flex w-full flex-col gap-4 text-left" data-testid="tale-reveal">
      <p role="status" className="sr-only">{`Statement ${fib + 1} was the fib. You picked statement ${(tale.pick ?? 0) + 1} and staked ${finWord(stake)}. ${finWord(stake)} to ${hit ? 'you' : other.name}.`}</p>
      <div className="flex items-end justify-center gap-6" aria-hidden="true">
        <PartnerOtter who={me} size={72} mood={hit && !reduced ? 'delighted' : 'curious'} silent />
        <PartnerOtter who={other} size={72} mood={hit ? 'curious' : 'smug'} silent />
      </div>
      <p className="text-center font-display text-[1.375rem] font-semibold leading-tight">{caption}</p>
      <FinSwim fins={stake} toMe={hit} other={other.name} />
      <Statements tale={tale} pickedBy="You picked this" animate>
        {(i) => (i === fib ? null : (
          <button type="button" disabled={busy || (more !== undefined && more !== i)} aria-pressed={more === i} onClick={() => void hearMore(i)}
            className={cx('mt-2.5 min-h-11 w-full rounded-pill border-2 px-4 text-[0.9375rem] font-bold', more === i ? 'border-good bg-good-soft' : more !== undefined ? 'border-line text-ink-3' : 'border-line-strong bg-surface-2')}>
            {more === i ? 'On the list' : 'Tell me more'}
          </button>
        ))}
      </Statements>
      <p className="text-center text-[0.9375rem] text-ink-2">{more === undefined ? 'Tap a truth to hear more.' : `${other.name} owes you that story.`}</p>
      <Card><h3 className="mb-3 font-display text-lg font-semibold leading-snug">Stamp the fib?</h3><StampTray onStamp={(s) => void giveIt(s)} given={stamp} /></Card>
      <Button size="lg" block onClick={p.onNext}>Next</Button>
    </div>
  );
}

/** A tale of mine that my partner has dealt with since I last looked. */
export function MyTaleLanded(p: { matchId: string; k: number; tale: Tale; onNext: () => void }): JSX.Element {
  const { tale, k } = p;
  const { me, partner, other } = usePair();
  const { docs } = useCollection<TailView>(TAILVIEWS);
  const wanted = partner ? docs.find((d) => d.id === `${p.matchId}.${partner.id}`)?.data?.more?.[k] : undefined;
  const hooked = tale.pick !== undefined && !caught(tale);
  const stake = tale.stake ?? 1;
  const title = tale.passed ? 'This one drifted by. No fins moved.' : hooked ? `Swallowed whole. ${finWord(stake)} to you.` : `Caught. ${finWord(stake)} to ${other.name}.`;
  useEffect(() => { sfx.play(tale.passed ? 'slide' : 'flip'); if (hooked) haptics.success(); }, [tale.passed, hooked]);
  return (
    <div className="flex w-full flex-col gap-4 text-left" data-testid="tale-result">
      <p className="text-center text-[0.75rem] font-extrabold uppercase tracking-[0.09em] text-ink-3">Your tale: {tale.cat.text}</p>
      {tale.passed ? null : (
        <div className="flex items-end justify-center gap-6" aria-hidden="true"><PartnerOtter who={me} size={72} mood={hooked ? 'smug' : 'curious'} silent /><PartnerOtter who={other} size={72} mood={hooked ? 'curious' : 'delighted'} silent /></div>
      )}
      <div className="text-center" role="status">
        <p className="font-display text-[1.375rem] font-semibold leading-tight">{title}</p>
        {tale.passed ? null : <p className="mt-1 text-[0.9375rem] text-ink-2">{other.name} picked #{(tale.pick ?? 0) + 1} and staked {finWord(stake)}.</p>}
      </div>
      {tale.passed ? (
        <ol className="flex flex-col gap-2">{tale.s.map((s, i) => <li key={s} className="rounded-[1.125rem] border-2 border-line bg-surface px-3.5 py-3 font-bold leading-snug [overflow-wrap:anywhere]">{i + 1}. {s}</li>)}</ol>
      ) : (
        <>
          <FinSwim fins={stake} toMe={hooked} other={other.name} />
          <Statements tale={tale} pickedBy={`${other.name} picked this`} animate />
        </>
      )}
      {wanted !== undefined ? <Rise delay={0.4}><HostLine text={`${other.name} wants the story behind: “${tale.s[wanted]}”`} /></Rise> : null}
      <Button size="lg" block onClick={p.onNext}>Next</Button>
    </div>
  );
}
