// While something floats there is always something else to do (spec 3.5). Never a dead end, never a nudge.
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import { day } from '@/core/services';
import { toast } from '@/core/ui';
import { barnacle } from '@/kits/party-play-kit';
import { HostLine, SealedBubble, WaitingPanel } from '@/kits/party-stage-kit';
import type { WaitingPanelProps } from '@/kits/party-stage-kit';
import type { Started } from '../hooks/useCreate';
import { useCreate } from '../hooks/useCreate';
import { useFactsSessions } from '../hooks/useFactsSessions';
import { usePair } from '../hooks/usePair';
import { useOpenCatch } from '../hooks/useSolo';
import { useTailsLists } from '../hooks/useTails';

/** Says what went wrong, in one place. Returns the id when nothing did. */
export function startedId(r: Started | null): string | null {
  if (!r) return null;
  if ('id' in r) return r.id;
  toast(r.problem === 'full' ? 'Three rounds are already floating.' : r.problem === 'empty' ? 'The facts are resting. Try again in a moment.'
    : r.problem === 'offline' ? 'Starting this one together needs a connection. Try again in a moment.' : 'The net got tangled. Try again.', { tone: 'warn' });
  return null;
}

type Action = WaitingPanelProps['actions'][number];

export function useAwayActions(): { deal: Action | null; tale: Action | null; solo: Action; sandbar: Action; castOff: () => Promise<void>; casting: boolean } {
  const nav = useNav();
  const { partner } = usePair();
  const { canBank, resume } = useFactsSessions();
  const tails = useTailsLists();
  const create = useCreate();
  const open = useOpenCatch();
  const { features } = useFeatures();
  const castOff = async (): Promise<void> => {
    const id = open ?? startedId(await create.startSolo());
    if (id) nav.go(`/solo/${id}`);
  };
  const mine = tails.myTurn[0];
  return {
    deal: canBank && resume.length === 0 ? { label: 'Deal another', onPress: () => nav.go('/new') } : null,
    tale: !partner ? null : mine ? { label: 'Play your Tall Tail', onPress: () => nav.go(`/tails/m/${mine.id}`) }
      : tails.full ? null : { label: 'Start a Tall Tail', onPress: () => nav.go('/tails/new') },
    solo: { label: 'Cast off with Barnacle', hint: 'Three facts, just you and him', onPress: () => void castOff() },
    sandbar: features.some((f) => f.id === 'party-sandbar') ? { label: 'Back to the Sandbar', onPress: () => nav.open('party-sandbar') }
      : { label: 'Back to the start', onPress: () => nav.go('/') },
    castOff,
    casting: create.busy === 'solo',
  };
}

export function Waiting(p: { headline: string; seed: string; popping?: boolean; count?: number; onKeepGoing?: () => void }): JSX.Element {
  const away = useAwayActions();
  const actions = p.onKeepGoing
    ? [{ label: 'Keep going', hint: 'Write the next one now', onPress: p.onKeepGoing }, away.sandbar]
    : [away.deal, away.tale, away.solo, away.sandbar].filter((a) => a !== null);
  return (
    <>
      <div className="flex justify-center pb-1 pt-4"><SealedBubble state={p.popping ? 'both' : 'mine'} size="lg" count={p.popping ? undefined : p.count} /></div>
      <WaitingPanel headline={p.headline} actions={actions} />
      <HostLine text={barnacle.line('waiting', `${p.seed}:${day.today()}`)} />
    </>
  );
}
