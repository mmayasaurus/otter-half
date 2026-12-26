// Barnacle's Catch: three facts, just me and Barnacle, stored pick by pick (spec 3.8).
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';
import { rng } from '@/core/gamekit';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { db, useDoc, useMe } from '@/core/sdk';
import { Button, Card, EmptyState, OtterAvatar, Screen, Skeleton, cx, toast } from '@/core/ui';
import { barnacle, finishPlay, useFinishReceipt } from '@/kits/party-play-kit';
import { HostLine, SummaryCard } from '@/kits/party-stage-kit';
import { LOG, MODULE_ID, SOLO } from '../config';
import { FISHY_LINES } from '../content/lines';
import { useCreate } from '../hooks/useCreate';
import { optionText, soloLineup } from '../logic/lineup';
import { barnaclePick, scoreSolo } from '../logic/score';
import type { FactSnap, OptionId, SoloRun as Run } from '../logic/types';
import { startedId } from '../parts/Away';
import { MonocleGlyph } from '../parts/glyphs';
import { Rise } from '../parts/motion';
import { StemCard } from '../parts/StemCard';
import { LineUp } from './PickView';

const TITLE = "Barnacle's Catch";

export function SoloScreen({ id }: { id: string }): JSX.Element {
  const nav = useNav();
  const me = useMe();
  const { data: run, loading } = useDoc<Run>(SOLO, id);
  const home = (): void => nav.go('/', { replace: true });
  if (loading && !run) return <Screen title={TITLE} back={home}><Skeleton variant="card" height="9rem" /><Skeleton variant="card" height="14rem" className="mt-4" /></Screen>;
  if (!run || run.by !== me.id) {
    return <Screen title={TITLE} back={home}><EmptyState icon="🎣" title="This one drifted off." body="Barnacle has already put the boat away." action={<Button onClick={home}>Back to Something Fishy</Button>} /></Screen>;
  }
  return <Catch key={id} id={id} run={run} onExit={home} />;
}

function Catch({ id, run, onExit }: { id: string; run: Run; onExit: () => void }): JSX.Element {
  const total = run.facts.length;
  /** The answer on show right after a pick. A reopened run goes on at the first fact without one. */
  const [showing, setShowing] = useState<number | null>(null);
  const at = showing ?? run.picks.length;

  const lock = (pick: OptionId | null): void => {
    const picks = [...run.picks, pick];
    db.merge(SOLO, id, { picks, ...(picks.length === total ? { done: true } : {}) }).catch((err) => {
      console.warn(LOG, 'catch', err);
      toast('That did not stick. Try once more.', { tone: 'warn' });
      setShowing(null);
    });
    setShowing(picks.length - 1);
  };

  if (at >= total) return <CatchResult id={id} run={run} onExit={onExit} />;
  return (
    <SoloFact key={at} id={id} i={at} total={total} fact={run.facts[at]!} answered={showing === at} pick={run.picks[at] ?? null} onLock={lock} onExit={onExit}
      onNext={() => setShowing(null)} />
  );
}

function Dots({ i, total }: { i: number; total: number }): JSX.Element {
  return (
    <div role="img" aria-label={`Fact ${i + 1} of ${total}`} className="flex justify-center gap-2 pb-2">
      {Array.from({ length: total }, (_, k) => <span key={k} aria-hidden="true" className={cx('h-2 rounded-pill', k === i ? 'w-6 bg-primary' : k < i ? 'w-2 bg-primary' : 'w-2 bg-line-strong')} />)}
    </div>
  );
}

function SoloFact(p: { id: string; i: number; total: number; fact: FactSnap; answered: boolean; pick: OptionId | null; onLock: (pick: OptionId | null) => void; onNext: () => void; onExit: () => void }): JSX.Element {
  const { fact, id, i } = p;
  const reduced = useReducedMotion();
  const [pick, setPick] = useState<OptionId>();
  const his = barnaclePick(id, i, fact.difficulty);
  const right = p.pick === 'T';

  const lockIn = (): void => {
    if (!pick) return;
    haptics.medium();
    sfx.play(pick === 'T' ? 'success' : 'splash', { volume: 0.7 });
    p.onLock(pick);
  };
  const last = i === p.total - 1;
  return (
    <Screen title={TITLE} back={p.onExit} headerExtra={<Dots i={i} total={p.total} />} footer={p.answered ? (
      <Button size="lg" block iconRight={ArrowRight} onClick={() => { haptics.tap(); p.onNext(); }}>{last ? 'See the catch' : 'Next'}</Button>
    ) : (
      <>
        <Button size="lg" block disabled={!pick} onClick={lockIn}>Lock it in</Button>
        <Button variant="ghost" block className="mt-1" onClick={() => { sfx.play('splash', { volume: 0.5 }); p.onLock(null); }}>Skip</Button>
      </>
    )}>
      <div className="flex flex-col gap-4">
        <StemCard stem={fact.text} eyebrow="Which one is true?" size="md" {...(p.answered ? { truth: optionText('T', fact, null), fresh: true } : {})} />
        {!p.answered ? (
          <>
            {i === 0 ? <HostLine text={rng(`${id}:start`).pick([...FISHY_LINES.catchStart])} /> : null}
            <LineUp id={`${id}:${i}`} options={soloLineup(fact, id, i)} value={pick} onPick={(o) => { setPick(o); sfx.play('tick'); }} />
          </>
        ) : (
          <>
            <p role="status" className={cx('rounded-card px-4 py-3 text-center font-display text-lg font-semibold', right ? 'bg-good-soft' : 'bg-surface-2')}>
              {p.pick === null ? 'You let that one swim by.' : right ? 'You found it.' : 'That one was Barnacle\'s bait.'}
              {p.pick !== null && !right ? <span className="mt-1 block font-body text-[0.9375rem] font-semibold text-ink-2">You picked {optionText(p.pick, fact, null)}</span> : null}
            </p>
            <Rise delay={reduced ? 0 : 0.55}>
              <Card>
                <div className="flex items-center gap-3">
                  <motion.span aria-hidden="true" className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-surface-2 text-ink-2"
                    animate={reduced ? {} : his === 'T' ? { y: [0, -7, 0, -4, 0] } : { rotate: [0, -9, 9, 0], y: [0, 3, 0] }} transition={{ delay: 0.9, duration: 0.7 }}>
                    <MonocleGlyph size={26} />
                  </motion.span>
                  <p className="min-w-0 leading-snug">
                    <span className="block font-bold [overflow-wrap:anywhere]">Barnacle went for: {optionText(his, fact, null)}</span>
                    <span className="flex items-center gap-1 text-[0.875rem] text-ink-2">{his === 'T' ? <><Check size={15} strokeWidth={3.5} aria-hidden="true" className="text-good" />The truth. He is being smug about it.</> : 'His own bait. He says it was on purpose.'}</span>
                  </p>
                </div>
              </Card>
            </Rise>
            <Rise delay={reduced ? 0 : 0.8}><HostLine text={fact.payoff} /></Rise>
          </>
        )}
      </div>
    </Screen>
  );
}

function CatchResult({ id, run, onExit }: { id: string; run: Run; onExit: () => void }): JSX.Element {
  const nav = useNav();
  const me = useMe();
  const create = useCreate();
  const receipt = useFinishReceipt(`solo.${id}`);
  const score = scoreSolo(id, run.facts, run.picks);
  const paid = useRef(false);
  const { answered, winner } = score;

  useEffect(() => {
    if (paid.current || receipt) return;
    paid.current = true;
    finishPlay({ id: `solo.${id}`, moduleId: MODULE_ID }, {
      tier: answered >= 2 ? 'quick' : 'none', outcome: { kind: 'versus', winner: winner === 'me' ? me.id : winner },
      participants: [me.id], mode: 'solo', stats: { soloRuns: 1 }, feed: null,
    }).catch((err) => { paid.current = false; console.warn(LOG, 'finishing a catch', err); });
  }, [id, receipt, answered, winner, me.id]);

  const line = answered === 0 ? barnacle.line('skip', id) : winner === 'draw' ? rng(`${id}:draw`).pick([...FISHY_LINES.soloDraw]) : barnacle.line(winner === 'me' ? 'solo-win' : 'solo-loss', id);
  const again = async (): Promise<void> => {
    const next = startedId(await create.startSolo());
    if (next) nav.go(`/solo/${next}`, { replace: true });
  };
  return (
    <Screen title={TITLE} back={onExit}>
      <div className="flex flex-col gap-4">
        <div className="flex items-end justify-center gap-6 pt-2" aria-hidden="true">
          <OtterAvatar look={me.otter} size={92} mood={winner === 'me' ? 'excited' : 'happy'} />
          <span className="mb-1 flex h-20 w-20 items-center justify-center rounded-full bg-surface-2 text-ink-2"><MonocleGlyph size={44} /></span>
        </div>
        <SummaryCard title={`You ${score.me} · Barnacle ${score.barnacle}`}
          lines={[answered === 0 ? 'All three swam by.' : `${score.me === 1 ? 'One truth' : `${score.me} truths`} out of ${answered} on your line.`]}
          rewards={receipt && receipt.shells > 0 ? { shells: receipt.shells, pearls: receipt.pearls } : undefined}
          primary={{ label: 'Cast off again', onPress: () => void again() }} secondary={{ label: 'Done', onPress: onExit }}>
          <ul className="flex flex-col gap-2 text-[0.9375rem] leading-snug">
            {run.facts.map((f, i) => (
              <li key={f.id} className="flex items-start gap-2">
                <Check size={17} strokeWidth={3.5} aria-hidden="true" className={cx('mt-0.5 flex-none', run.picks[i] === 'T' ? 'text-good' : 'text-transparent')} />
                <span className="min-w-0">{f.text.replace('____', optionText('T', f, null))}</span>
              </li>
            ))}
          </ul>
        </SummaryCard>
        <HostLine text={line} />
      </div>
    </Screen>
  );
}
