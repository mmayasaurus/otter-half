// Three words each, and the ones that came back (spec 3.10).
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Waves } from 'lucide-react';
import { semitones, sfx, useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import { cx } from '@/core/ui';
import { FollowUp, PartnerOtter, PromptCard, RevealStage, TalkingOverlay, popDelay } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import { ECHO_WORDS } from '../config';
import { echoCaption } from '../content/lines';
import type { Later } from '../hooks/useLater';
import { echoText } from '../logic/text';
import type { EchoPair } from '../logic/types';

const label = (near: boolean): string => (near ? 'echo (near spelling)' : 'echo');

function Words({ words, joined }: { words: readonly string[]; joined: ReadonlySet<number> }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {words.map((w, i) => (
        <li key={i} className={cx('flex min-h-9 items-center justify-between gap-1.5 rounded-control px-2.5 py-1.5 font-semibold leading-tight', joined.has(i) ? 'bg-accent-soft text-ink' : 'bg-surface-2 text-ink')}>
          <span className="min-w-0 [overflow-wrap:anywhere]">{w}</span>
          {joined.has(i) ? <Waves size={17} className="shrink-0 text-accent" aria-label="echo" /> : null}
        </li>
      ))}
    </ul>
  );
}

/** Two words drift together and a wave ties them. */
function Joined({ a, b, near, order }: { a: string; b: string; near: boolean; order: number }) {
  const reduced = useReducedMotion();
  const from = (x: number) => (reduced ? { opacity: 0 } : { opacity: 0, x });
  const go = { duration: 0.42, delay: reduced ? 0 : order * 0.18, ease: 'easeOut' as const };
  return (
    <li data-echo={near ? 'near' : 'exact'} className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center">
      <motion.span initial={from(-28)} animate={{ opacity: 1, x: 0 }} transition={go} className="min-w-0 font-display text-lg font-semibold leading-tight [overflow-wrap:anywhere]">{a}</motion.span>
      <motion.svg initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ ...go, delay: go.delay + 0.2 }} width="44" height="12" viewBox="0 0 44 12" aria-hidden="true" className="text-accent">
        <path d="M2 6 q5 -6 10 0 t10 0 t10 0 t10 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </motion.svg>
      <motion.span initial={from(28)} animate={{ opacity: 1, x: 0 }} transition={go} className="min-w-0 font-display text-lg font-semibold leading-tight [overflow-wrap:anywhere]">{b}</motion.span>
      <span className="text-sm font-bold text-ink-2">{label(near)}</span>
    </li>
  );
}

export function EchoReveal(p: {
  word: string; index: number; seed: string; mine: string[]; theirs: string[];
  /** Mine first, whichever seat I have. */
  pairs: readonly EchoPair[]; me: Who; other: Who; sealedAt: number; followUp?: { text: string } & Later; onSeen: () => void;
}) {
  const { mine, theirs, pairs, me, other } = p;
  const [delay] = useState(() => popDelay(p.sealedAt, now()));
  const [settled, setSettled] = useState(false);
  const [talking, setTalking] = useState(false);
  const n = pairs.length;
  const { onSeen } = p;
  const seen = useRef(false);
  useEffect(() => {
    if (!settled || seen.current) return;
    seen.current = true;
    if (n < ECHO_WORDS) for (let i = 0; i < n; i++) sfx.play('pop', { pitch: semitones(i * 4), delay: i * 0.18, volume: 0.8 });
    onSeen();
  }, [settled, onSeen, n]);
  const said = (words: readonly string[]): string => words.join(', ');

  return (
    <>
      <PromptCard size="md" eyebrow="Echo" text={p.word} />
      <RevealStage me={me} partner={other} verdict={n === ECHO_WORDS ? 'twin' : 'none'} caption={echoCaption(p.seed, p.index, n)} delayMs={delay} onDone={() => setSettled(true)}
        answers={{ me: said(mine), partner: said(theirs) }}
        left={<Words words={mine} joined={new Set(pairs.map((x) => x[0]))} />} right={<Words words={theirs} joined={new Set(pairs.map((x) => x[1]))} />} />
      {settled ? (
        <div data-echoes={n} className="rounded-card bg-surface-2 px-4 py-3.5">
          <div className="flex items-center justify-center gap-3">
            {n === 0 ? <PartnerOtter who={me} mood="curious" size={44} silent /> : null}
            <p className="nums font-display text-2xl font-semibold leading-none">{n} of {ECHO_WORDS}</p>
            {n === 0 || n === ECHO_WORDS ? <PartnerOtter who={other} mood={n === 0 ? 'curious' : 'delighted'} size={44} silent /> : null}
          </div>
          {n > 0 ? <ul className="mt-3 flex flex-col gap-2.5">{pairs.map(([i, j, near], k) => <Joined key={`${i}.${j}`} a={mine[i]!} b={theirs[j]!} near={near} order={k} />)}</ul> : null}
          <p className="sr-only">{echoText(mine, theirs, pairs, other.name, ([i]) => mine[i]!)}</p>
        </div>
      ) : null}
      {settled && p.followUp ? (
        <FollowUp text={p.followUp.text} onTellMeLater={p.followUp.onTellMeLater} laterDone={p.followUp.done} onTalking={() => setTalking(true)} />
      ) : null}
      {talking ? <TalkingOverlay onResume={() => setTalking(false)} /> : null}
    </>
  );
}
