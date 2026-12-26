// One fact comes up: the truth, who wrote every option, who took which bait, and what it earned (spec 3.6).
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { motion } from 'motion/react';
import { rng } from '@/core/gamekit';
import { haptics, useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import { HostLine, RevealStage, popDelay } from '@/kits/party-stage-kit';
import { FISHY_LINES } from '../content/lines';
import { usePair } from '../hooks/usePair';
import type { MyView } from '../hooks/useViews';
import { sameText } from '../logic/fake';
import { optionText } from '../logic/lineup';
import { breakdown, pointsFor, verdictFor } from '../logic/score';
import type { FactsEntry, FactsSession, OptionId } from '../logic/types';
import { FakeStamp } from '../parts/FakeStamp';
import { Rise } from '../parts/motion';
import { StemCard } from '../parts/StemCard';
import { WhoWroteWhat } from '../parts/WhoWroteWhat';

function Column(p: { text: string; tag: string; points: number; how: string; wiggle: boolean }): JSX.Element {
  const reduced = useReducedMotion();
  return (
    <div className="flex h-full flex-col">
      <motion.p className="font-display text-[1.125rem] font-semibold leading-snug [overflow-wrap:anywhere] [hyphens:auto]"
        animate={p.wiggle && !reduced ? { rotate: [0, -7, 6, -5, 3, 0], x: [0, -3, 3, -2, 0] } : {}} transition={{ duration: 0.8, delay: 0.35 }}>
        {p.text}
      </motion.p>
      <p className="mt-1 text-[0.8125rem] font-bold leading-snug text-ink-2">{p.tag}</p>
      <div className="mt-auto pt-2.5">
        <p className="nums font-display text-xl font-semibold leading-none text-shell">+{p.points}</p>
        {p.how ? <p className="mt-1 text-[0.8125rem] leading-snug text-ink-2">{p.how}</p> : null}
      </div>
    </div>
  );
}

export function FactReveal(p: {
  session: FactsSession; f: number; mine: FactsEntry; theirs: FactsEntry; myFake: string | null; theirFake: string | null; view: MyView; onSeen: () => void;
}): JSX.Element | null {
  const { session, f, myFake, theirFake } = p;
  const { me, other } = usePair();
  const fact = session.config.facts[f]!;
  const [delay] = useState(() => popDelay(Math.max(p.mine.sealedAt, p.theirs.sealedAt), now()));
  const [settled, setSettled] = useState(false);
  const [popped, setPopped] = useState(false);
  const x = p.mine.answer && 'pick' in p.mine.answer ? p.mine.answer.pick : null;
  const y = p.theirs.answer && 'pick' in p.theirs.answer ? p.theirs.answer.pick : null;

  // The sentence fills in together with the pop.
  useEffect(() => {
    const id = setTimeout(() => setPopped(true), delay);
    return () => clearTimeout(id);
  }, [delay]);

  const { onSeen } = p;
  const seen = useRef(false);
  useEffect(() => {
    if (!settled || seen.current) return;
    seen.current = true;
    if (x === 'T' && y === 'T') haptics.success(); else haptics.light();
    onSeen();
  }, [settled, onSeen, x, y]);

  if (x === null || y === null) return null;
  const { verdict, caption } = verdictFor(x, y, other.name);
  const [mine, theirs] = pointsFor(x, y);
  const tag = (pick: OptionId, author: string): string => (pick === 'T' ? 'the truth' : pick === 'P' ? `${author} fake` : "Barnacle's decoy");
  const truth = optionText('T', fact, null);
  const twin = sameText(myFake, theirFake);
  const bank = rng(`${session.seed}:${f}:line`);
  return (
    <>
      <StemCard stem={fact.text} eyebrow={`Fishy fact ${f + 1}`} size="md" {...(popped || settled ? { truth, fresh: true } : {})} />
      <RevealStage me={me} partner={other} verdict={verdict} delayMs={delay} onDone={() => setSettled(true)}
        caption={verdict === 'none' ? bank.pick(['Barnacle caught you both. Barnacle is unbearable about it.', ...FISHY_LINES.caughtBoth]) : caption}
        answers={{ me: optionText(x, fact, theirFake), partner: optionText(y, fact, myFake) }}
        left={<Column text={optionText(x, fact, theirFake)} tag={tag(x, `${other.name}'s`)} points={mine} how={breakdown(x, y)} wiggle={x === 'P'} />}
        right={<Column text={optionText(y, fact, myFake)} tag={tag(y, 'your')} points={theirs} how={breakdown(y, x)} wiggle={y === 'P'} />} />
      {settled ? (
        <>
          <p role="status" className="sr-only">The truth was {truth}. {fact.payoff}</p>
          <WhoWroteWhat fact={fact} myFake={myFake} theirFake={theirFake} myPick={x} theirPick={y} />
          {twin ? <Rise delay={0.4}><HostLine text={bank.pick([...FISHY_LINES.twinFake])} /></Rise> : null}
          <Rise delay={0.5}><HostLine text={fact.payoff} /></Rise>
          {theirFake && !twin ? <FakeStamp session={session} view={p.view} fakes={[{ f, text: optionText('P', fact, theirFake) }]} /> : null}
        </>
      ) : null}
    </>
  );
}
