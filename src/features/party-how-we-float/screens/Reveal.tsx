// The pop and the five beats after it (spec 3.6). It stays on screen until I leave, also once everything is watched.
import { useEffect, useMemo, useRef, useState } from 'react';
import { now } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { useReducedMotion } from '@/core/fx';
import { Button } from '@/core/ui';
import { leaveTo, useModuleSessions } from '@/kits/party-play-kit';
import { SealedBubble, SessionShell, SummaryCard, partySfx, popDelay } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import '../components/float.css';
import { Disclaimer } from '../components/Frames';
import { SilentWithdraw, useFinish } from '../hooks/useCards';
import { quizIdOf } from '../logic/open';
import { MODULE_ID } from '../types';
import type { FloatSession, Quiz, QuizCard, Reading } from '../types';
import { modelOf } from './CardBody';

export function Reveal(p: { session: FloatSession; quiz: Quiz; card: QuizCard; reading: Reading; me: Who; other: Who }) {
  const { session, quiz, card, reading, me, other } = p;
  const nav = useNav();
  const reduced = useReducedMotion();
  const model = useMemo(() => modelOf(quiz, reading, me, other), [quiz, reading, me, other]);
  const { beats } = model;
  const [delay] = useState(() => popDelay(reading.at, now()));
  const [shown, setShown] = useState(0); // beats on screen; 0 while the bubble is still whole
  const [quick, setQuick] = useState(false);
  const newest = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = setTimeout(() => { partySfx.pop(); setShown(1); }, delay);
    return () => clearTimeout(id);
  }, [delay]);
  useEffect(() => {
    if (shown > 1) newest.current?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  }, [shown, reduced]);

  const done = shown >= beats.length;
  const members = useMemo((): [string, string] => [me.id, other.id], [me.id, other.id]);
  const { receipt } = useFinish({ session, quiz, card, reading, members, due: done });
  const { mineWaiting } = useModuleSessions(MODULE_ID);
  const leftover = done ? mineWaiting.filter((s) => s.id !== session.id && s.createdBy === me.id && quizIdOf(s) === quiz.id) : [];

  const { launch } = session;
  const home = (): void => (launch && done ? leaveTo(launch.returnTo) : nav.go('/', { replace: true }));

  return (
    <SessionShell title={card.text} me={me} partner={other} onExit={home}
      footer={shown > 0 && !done ? (
        <div className="flex gap-3">
          <Button variant="ghost" size="lg" className="flex-1" onClick={() => { setQuick(true); setShown(beats.length); }}>Show it all</Button>
          <Button size="lg" className="flex-1" onClick={() => setShown((n) => n + 1)}>Next</Button>
        </div>
      ) : undefined}>
      <p className="psk-sr-only" aria-live="polite" data-said="">{quick ? '' : beats[shown - 1]?.said ?? ''}</p>
      {shown === 0 ? (
        <div data-popping="" className="flex flex-col items-center gap-4 py-16 text-center">
          <SealedBubble state="both" size="lg" />
          <p className="text-[1.0625rem] font-bold text-ink-2">Both sides are in.</p>
        </div>
      ) : beats.slice(0, shown).map((b, i) => (
        <div key={b.id} data-beat={b.id} ref={i === shown - 1 ? newest : undefined} className={reduced ? 'psk-fade' : i === 0 ? 'psk-content-in' : 'psk-rise'}>
          {b.render(quick || reduced ? 'still' : 'pop')}
        </div>
      ))}
      {done ? (
        <>
          <SummaryCard title="One float card, popped." lines={['It stays on your raft. Read it again whenever you like.']}
            rewards={receipt ? { shells: receipt.shells, pearls: receipt.pearls } : undefined}
            primary={{ label: 'All done', onPress: home }}
            secondary={launch ? undefined : { label: 'Another quiz', onPress: () => nav.go('/', { replace: true }) }} />
          <Disclaimer />
        </>
      ) : null}
      {leftover.map((s) => <SilentWithdraw key={s.id} id={s.id} />)}
    </SessionShell>
  );
}
