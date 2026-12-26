// While a bubble floats there is always something else to do (spec 3.4). Never a dead end, never a nudge.
import { useNav } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import { day } from '@/core/services';
import { barnacle } from '@/kits/party-play-kit';
import { HostLine, SealedBubble, WaitingPanel } from '@/kits/party-stage-kit';
import type { WaitingPanelProps } from '@/kits/party-stage-kit';
import { useConfSessions } from '../hooks/useConfSessions';
import { DECK_TITLES } from '../logic/types';
import type { DeckKey } from '../logic/types';

/** The Sandbar's shelf of titles, or our own list when that module is not there. */
export function useTitleShelf(): () => void {
  const nav = useNav();
  const { features } = useFeatures();
  const sandbar = features.some((f) => f.id === 'party-sandbar');
  return () => (sandbar ? nav.open('party-sandbar', '/shelf/titles') : nav.go('/history?at=titles'));
}

export function Waiting(p: { deck: DeckKey; headline: string; seed: string; count: number; popping?: boolean; onKeepGoing?: () => void; short?: boolean }) {
  const nav = useNav();
  const { canBank, resumeOf } = useConfSessions();
  const { features } = useFeatures();
  const shelf = useTitleShelf();
  const other: DeckKey = p.deck === 'which' ? 'never' : 'which';
  const actions: WaitingPanelProps['actions'] = [];
  if (p.onKeepGoing) actions.push({ label: 'Keep going', onPress: p.onKeepGoing, hint: 'Answer the next one now' });
  actions.push({ label: 'Write a bottle', onPress: () => nav.go(`/bottles?deck=${p.deck}`) });
  if (!p.short) {
    if (canBank) {
      actions.push({
        label: 'Deal the other deck', hint: DECK_TITLES[other],
        onPress: () => { const open = resumeOf(other); nav.go(open ? `/s/${open.id}` : `/new?deck=${other}`); },
      });
    }
    actions.push({ label: 'Look at the title shelf', onPress: shelf });
    actions.push(features.some((f) => f.id === 'party-sandbar')
      ? { label: 'Back to the Sandbar', onPress: () => nav.open('party-sandbar') }
      : { label: 'Back to the start', onPress: () => nav.go('/') });
  }
  return (
    <>
      <div className="flex justify-center pb-1 pt-4"><SealedBubble state={p.popping ? 'both' : 'mine'} count={p.count} size="lg" /></div>
      <WaitingPanel headline={p.headline} actions={actions} />
      <HostLine text={barnacle.line('waiting', `${p.seed}:${day.today()}`)} />
    </>
  );
}
