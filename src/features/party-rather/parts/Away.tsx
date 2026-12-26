// While a bubble floats there is always something else to do (spec 3.4). Never a dead end, never a nudge.
import { useNav } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import { day } from '@/core/services';
import { toast } from '@/core/ui';
import { barnacle } from '@/kits/party-play-kit';
import { HostLine, SealedBubble, WaitingPanel } from '@/kits/party-stage-kit';
import type { WaitingPanelProps } from '@/kits/party-stage-kit';
import { useCreate } from '../hooks/useCreate';
import type { Started } from '../hooks/useCreate';
import { usePartnerHere } from '../hooks/usePair';
import { useRatherSessions } from '../hooks/useRatherSessions';

/** Says what went wrong, in one place. Returns the session id when nothing did. */
export function startedId(r: Started | null): string | null {
  if (!r) return null;
  if ('id' in r) return r.id;
  toast(r.problem === 'full' ? 'Three are already floating.' : r.problem === 'empty' ? 'Those tones are resting.'
    : r.problem === 'offline' ? 'Starting this one together needs a connection. Try again in a moment.' : 'That got tangled. Try once more.',
    { tone: 'warn' });
  return null;
}

export function useStartSplit(): { start: () => Promise<void>; busy: boolean; open: boolean } {
  const nav = useNav();
  const { startSplit, splitOpen, busy } = useCreate();
  const { resumeOf } = useRatherSessions();
  const here = usePartnerHere();
  return {
    busy: busy === 'split-second',
    open: splitOpen,
    start: async () => {
      const ready = resumeOf('split-second');
      const id = ready ? ready.id : startedId(await startSplit(here ? 'live' : 'async'));
      if (id) nav.go(`/s/${id}`);
    },
  };
}

export function Waiting(p: { headline: string; seed: string; popping?: boolean; onKeepGoing?: () => void; short?: boolean }) {
  const nav = useNav();
  const { canBank, resumeOf } = useRatherSessions();
  const split = useStartSplit();
  const { features } = useFeatures();
  const actions: WaitingPanelProps['actions'] = [];
  if (p.onKeepGoing) actions.push({ label: 'Keep going', onPress: p.onKeepGoing, hint: 'Answer the next one now' });
  actions.push({ label: 'Write a bottle', onPress: () => nav.go('/bottles') });
  if (!p.short) {
    if (canBank && !resumeOf('dilemmas')) actions.push({ label: 'Deal another', onPress: () => nav.go('/new') });
    if (split.open && (canBank || resumeOf('split-second'))) actions.push({ label: 'Play Split Second', onPress: () => void split.start() });
    actions.push(features.some((f) => f.id === 'party-sandbar')
      ? { label: 'Back to the Sandbar', onPress: () => nav.open('party-sandbar') }
      : { label: 'Back to the start', onPress: () => nav.go('/') });
  }
  return (
    <>
      <div className="flex justify-center pb-1 pt-4"><SealedBubble state={p.popping ? 'both' : 'mine'} size="lg" /></div>
      <WaitingPanel headline={p.headline} actions={actions} />
      <HostLine text={barnacle.line('waiting', `${p.seed}:${day.today()}`)} />
    </>
  );
}
