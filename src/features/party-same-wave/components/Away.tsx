// While something floats there is always something else to do (spec 3.5). Never a dead end, never a nudge.
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import { day } from '@/core/services';
import { toast } from '@/core/ui';
import { barnacle } from '@/kits/party-play-kit';
import { HostLine, SealedBubble, WaitingPanel } from '@/kits/party-stage-kit';
import type { WaitingPanelProps } from '@/kits/party-stage-kit';
import type { Started } from '../hooks/useCreate';
import { useWaveSessions } from '../hooks/useWaveSessions';

/** Says what went wrong, in one place. Returns the session id when nothing did. */
export function startedId(r: Started | null): string | null {
  if (!r) return null;
  if ('id' in r) return r.id;
  toast(r.problem === 'full' ? 'Three are already floating.' : r.problem === 'empty' ? 'Those packs are resting. Switch one on in Packs.'
    : r.problem === 'offline' ? 'Starting this one together needs a connection. Try again in a moment.' : 'The deck got tangled. Try again.',
    { tone: 'warn' });
  return null;
}

export function useAwayActions(short: boolean): WaitingPanelProps['actions'] {
  const nav = useNav();
  const { canBank, resumeOf } = useWaveSessions();
  const { features } = useFeatures();
  const actions: WaitingPanelProps['actions'] = [
    { label: 'Warm up with Barnacle', onPress: () => nav.go('/warmup') },
    { label: 'Write a line', onPress: () => nav.go('/bottles') },
  ];
  if (short) return actions;
  if (canBank && !resumeOf('buoy')) actions.push({ label: 'Start another', onPress: () => nav.go('/new') });
  actions.push(features.some((f) => f.id === 'party-sandbar')
    ? { label: 'Back to the Sandbar', onPress: () => nav.open('party-sandbar') }
    : { label: 'Back to the start', onPress: () => nav.go('/') });
  return actions;
}

export function Waiting(p: { headline: string; seed: string; both?: boolean; short?: boolean; onKeepGoing?: () => void; change?: { label: string; onPress: () => void } }) {
  const away = useAwayActions(p.short === true || p.onKeepGoing !== undefined);
  const actions = p.onKeepGoing ? [{ label: 'Keep going', onPress: p.onKeepGoing, hint: 'Answer the next seed now' }, ...away] : away;
  return (
    <>
      <div className="flex justify-center pb-1 pt-4"><SealedBubble state={p.both ? 'both' : 'mine'} size="lg" /></div>
      <WaitingPanel headline={p.headline} actions={actions} />
      {p.change ? (
        <button type="button" onClick={p.change.onPress} className="mx-auto min-h-11 px-4 text-[0.9375rem] font-bold text-ink-2 underline decoration-2 underline-offset-4">{p.change.label}</button>
      ) : null}
      <HostLine text={barnacle.line('waiting', `${p.seed}:${day.today()}`)} />
    </>
  );
}

/** Something I sealed, drifting up. Decoration only. Give it a new `n` for every seal; 0 = nothing yet. */
export function Lift({ n, bubbles = 1 }: { n: number; bubbles?: 1 | 3 }) {
  const reduced = useReducedMotion();
  if (reduced || n === 0) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      <AnimatePresence>
        {Array.from({ length: bubbles }, (_, i) => (
          <motion.div key={`${n}.${i}`} className="absolute left-1/2 top-[55%] -ml-9"
            initial={{ opacity: 0, scale: 0.3, y: 40, x: (i - 1) * 60 * (bubbles - 1) / 2 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [0.3, bubbles === 3 ? 0.6 : 1, 0.6, 0.3], y: [40, -20, -220, -420] }}
            transition={{ duration: 0.95, delay: i * 0.09, times: [0, 0.25, 0.7, 1], ease: 'easeInOut' }}>
            <SealedBubble state="mine" size="md" label="" />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function Pill({ text }: { text: string }) {
  return <p role="status" className="mx-auto mb-2 w-fit rounded-pill bg-accent-soft px-4 py-1.5 text-sm font-bold text-ink">{text}</p>;
}
