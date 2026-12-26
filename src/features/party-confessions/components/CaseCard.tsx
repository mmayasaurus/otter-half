// "Make your case" (spec 4.4): a calm half minute for two different answers. It records nothing and never blocks.
import { useEffect, useRef, useState } from 'react';
import { Check, Waves } from 'lucide-react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button, cx } from '@/core/ui';
import { CountdownRing, PartnerOtter } from '@/kits/party-stage-kit';
import type { Who as Person } from '@/kits/party-stage-kit';
import type { CaseStart } from '../hooks/useLiveLink';
import type { Later } from '../hooks/useLater';

const TICK_MS = 100;
const WORDS: Record<number, string> = { 30: 'Thirty seconds.', 60: 'Sixty seconds.' };

export function CaseCard(p: {
  step: number; headline: string;
  /** In speaking order; the same on both phones. */
  speakers: readonly [Person, Person];
  /** My own setting, in seconds; 0 = no timer. */
  seconds: number;
  later: Later; onTalking: () => void;
  /** The last timer my partner started, wherever they are. */
  remote: CaseStart | null; onStart: (c: CaseStart) => void;
}) {
  const reduced = useReducedMotion();
  const [run, setRun] = useState<{ at: number; ms: number } | null>(null);
  const [left, setLeft] = useState(0);
  const [over, setOver] = useState(false);
  const joined = useRef(0);
  const { remote, step } = p;

  const begin = (c: { at: number; ms: number }): void => { setLeft(c.ms); setOver(false); setRun(c); };
  const start = (): void => {
    const c = { at: now(), ms: p.seconds * 1000 };
    begin(c);
    p.onStart({ step, ...c });
  };

  // My partner tapped start on this very card: join in where they are.
  useEffect(() => {
    if (!remote || remote.step !== step || remote.at === joined.current || run || now() - remote.at >= remote.ms) return;
    joined.current = remote.at;
    begin({ at: remote.at, ms: remote.ms });
  }, [remote, step, run]);

  useEffect(() => {
    if (!run) return undefined;
    let frame = 0;
    let swapped = now() - run.at >= run.ms / 2;
    const tick = (): void => {
      const rest = Math.max(0, run.ms - (now() - run.at));
      if (!swapped && rest <= run.ms / 2) { swapped = true; sfx.play('splash'); haptics.light(); }
      if (rest <= 0) { sfx.tone(660, 0.25); setRun(null); setOver(true); return; }
      setLeft(Math.min(run.ms, Math.ceil(rest / TICK_MS) * TICK_MS));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run]);

  const [first, second] = p.speakers;
  const speaking = run && left <= run.ms / 2 ? second : first;
  const later = (
    <Button variant="ghost" className="flex-1 px-3" aria-disabled={p.later.done || undefined} onClick={p.later.onTellMeLater}
      icon={p.later.done ? <Check strokeWidth={3} aria-hidden="true" /> : undefined}>
      {p.later.done ? 'On the list' : 'Tell me later'}
    </Button>
  );

  return (
    <section data-case={run ? 'running' : over ? 'over' : 'idle'} className="rounded-card bg-surface p-4 text-ink shadow-card">
      <h2 className="font-display text-[1.25rem] font-semibold leading-tight">{p.headline}</h2>
      {run ? (
        <div className="mt-3 flex items-center gap-4">
          <CountdownRing calm ms={left} total={run.ms} size={72} />
          <ul className="flex min-w-0 flex-1 flex-col gap-1.5">
            {p.speakers.map((s) => {
              const on = s.id === speaking.id;
              return (
                <li key={s.id} data-speaking={on} className={cx('relative flex items-center gap-2 rounded-pill px-2 py-1', on ? 'font-extrabold' : 'text-ink-2')}>
                  {on ? <motion.span layoutId={reduced ? undefined : `case-${step}`} aria-hidden="true" className="absolute inset-0 rounded-pill bg-primary-soft" /> : null}
                  <span aria-hidden="true" className="relative flex"><PartnerOtter who={s} size={28} mood={on ? 'curious' : 'idle'} silent /></span>
                  <span className="relative min-w-0 flex-1 [overflow-wrap:anywhere]">{s.name}</span>
                  {on ? <Waves size={18} aria-hidden="true" className="relative flex-none text-primary" /> : null}
                </li>
              );
            })}
          </ul>
          <p role="status" className="psk-sr-only">{speaking.name} has the floor.</p>
        </div>
      ) : over ? (
        <>
          <p role="status" className="mt-1 leading-snug text-ink-2">Time. Let it stand, or settle it out loud.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {p.seconds > 0 ? <Button variant="ghost" className="flex-1 px-3" onClick={start}>Go again</Button> : null}
            {later}
          </div>
        </>
      ) : (
        <>
          <p className="psk-sr-only">You disagreed. Make your case, if you like.</p>
          <p className="mt-1 leading-snug text-ink-2">{p.seconds > 0 ? `${WORDS[p.seconds] ?? ''} ${first.name} starts; swap at the splash.` : `${first.name} starts. Take as long as you like.`}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {p.seconds > 0
              ? <Button variant="secondary" className="flex-1 px-3" onClick={start}>{`Start ${p.seconds} seconds`}</Button>
              : <Button variant="secondary" className="flex-1 px-3" onClick={p.onTalking}>We&apos;re talking</Button>}
            {later}
          </div>
        </>
      )}
    </section>
  );
}
