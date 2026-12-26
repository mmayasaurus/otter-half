// Both votes at once, and what they come to (spec 3.5 and 8).
import { useEffect, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { motion } from 'motion/react';
import { now } from '@/core/sdk';
import { sfx, useReducedMotion } from '@/core/fx';
import { RevealStage, popDelay } from '@/kits/party-stage-kit';
import type { Verdict } from '@/kits/party-stage-kit';
import { fill, passedOn } from '../logic/text';
import { otherSeat } from '../logic/resolve';
import { READER, outcomeLine, outcomeStrip, tell, tideRest } from '../strings';
import type { ReaderModel, StopView } from '../hooks/model';
import type { How, StopAnswer, TaleNode } from '../types';
import { TideToken } from './Tide';

const VERDICT: Record<How, Verdict> = { sync: 'twin', compromise: 'split', tide: 'split', easy: 'none', drift: 'none' };

/** What somebody voted for, in words. */
export function voteText(node: TaleNode, answer: StopAnswer | null): string {
  const v = answer && 'v' in answer ? answer.v : 'easy';
  return node.choices?.find((c) => c.id === v)?.label ?? READER.easy;
}

function Chip({ children }: { children: ReactNode }): JSX.Element {
  return <p className="text-center text-[1.0625rem] font-bold leading-snug [overflow-wrap:anywhere]">{children}</p>;
}

/** The plank the tale walks across: two halves that meet, or a third one floating up between them. */
function Plank({ how, text }: { how: How; text: string }): JSX.Element {
  const still = useReducedMotion();
  const from = still ? { opacity: 0 } : how === 'sync' ? { opacity: 0, scaleX: 0.55 } : { opacity: 0, y: 26, rotate: how === 'compromise' ? -3 : 0 };
  return (
    <motion.p data-outcome={how} initial={from} animate={{ opacity: 1, y: 0, rotate: 0, scaleX: 1 }} transition={still ? { duration: 0.2 } : { type: 'spring', stiffness: 190, damping: 17 }}
      className="rounded-control border-2 border-shell bg-shell-soft px-4 py-3 text-center font-display text-[1.0625rem] font-semibold leading-snug text-ink [overflow-wrap:anywhere]">
      {text}
    </motion.p>
  );
}

export function Reveal({ model, stop }: { model: ReaderModel; stop: StopView }): JSX.Element {
  const { node, me, other, seat, names } = model;
  const still = useReducedMotion();
  // Seen on an earlier visit: shown as it ended, without the ritual.
  const [instant] = useState(() => model.phase === 'after');
  const [delay] = useState(() => (stop.sealedAt === undefined ? undefined : popDelay(stop.sealedAt, now())));
  const settled = model.phase === 'after';
  const { how } = stop;
  // The two votes and what they come to belong on one screen, however long the page above them was.
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!instant) stage.current?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); }, [instant, settled, still]);

  useEffect(() => { if (settled && !instant && how === 'compromise') sfx.play('splash', { volume: 0.7 }); }, [settled, instant, how]);

  if (stop.kind === 'split') {
    const said = (theirs: boolean): { text: string; quoted: boolean } => {
      const words = theirs ? passedOn(node, otherSeat(seat), stop.theirs) : passedOn(node, seat, stop.mine);
      return words === null ? { text: theirs ? tell.theirs : tell.mine, quoted: false } : { text: fill(words, names), quoted: true };
    };
    const [mine, theirs] = [said(false), said(true)];
    const show = (s: { text: string; quoted: boolean }): ReactNode => <Chip>{s.quoted ? `“${s.text}”` : s.text}</Chip>;
    return (
      <div ref={stage}>
        <RevealStage layout="stack" verdict="none" me={me} partner={other} left={show(mine)} right={show(theirs)} answers={{ me: mine.text, partner: theirs.text }}
          instant={instant} onDone={model.seen} {...(delay === undefined ? {} : { delayMs: delay })} />
      </div>
    );
  }

  const [mine, theirs] = [voteText(node, stop.mine), voteText(node, stop.theirs)];
  const holder = stop.tide;
  const caption = how ? outcomeLine({
    how, seat, tide: holder, partner: other.name, mineEasy: stop.mine !== null && 'v' in stop.mine && stop.mine.v === 'easy',
    seed: `${model.seed}:${stop.slot}`, // the tale's own line for a third way follows on the plank
  }) : '';
  const went = node.choices?.find((c) => c.id === stop.pick)?.label ?? (node.compromise ? fill(node.compromise.line, names) : '');
  const nowMine = (how === 'tide' && settled ? otherSeat(holder) : holder) === seat;
  return (
    <div ref={stage} className="flex flex-col gap-3">
      <RevealStage layout="stack" verdict={how ? VERDICT[how] : 'none'} me={me} partner={other} left={<Chip>{mine}</Chip>} right={<Chip>{theirs}</Chip>}
        answers={{ me: mine, partner: theirs }} caption={caption} instant={instant} onDone={model.seen} {...(delay === undefined ? {} : { delayMs: delay })} />
      {settled && how && how !== 'compromise' ? <Plank how={how} text={outcomeStrip(how, went)} /> : null}
      {settled && how === 'compromise' ? <Plank how={how} text={went} /> : null}
      {how === 'tide' ? <TideToken me={me} other={other} mine={nowMine} text={tideRest(nowMine, other.name)} /> : null}
    </div>
  );
}
