// Ways onward: what to do while the table is sealed, and the strip of other word games. Installed games only.
import { useMemo } from 'react';
import { link } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import { useInbox } from '@/core/services';
import { MODULE, threeWays, type Way } from './rules';
import { usePracticeNumber } from './store';

const NEIGHBOURS = [
  { id: 'word-anemone', label: 'Anemone' },
  { id: 'word-kelp-code', label: 'Kelp Code' },
  { id: 'word-tidepool', label: 'Tidepool' },
  { id: 'word-flotsam', label: 'Flotsam' },
  { id: 'word-raft-tiles', label: 'Raft Tiles' },
  { id: 'word-squid-ink', label: 'Squid Ink' },
] as const;

/** Other word games this build has, in shelf order. */
export function useNeighbours(): Way[] {
  const { features } = useFeatures();
  return useMemo(
    () =>
      NEIGHBOURS.flatMap(({ id, label }) => {
        const feature = features.find((f) => f.id === id && f.status !== 'hidden');
        return feature ? [{ id, label, href: link(id, '/'), icon: feature.icon }] : [];
      }),
    [features],
  );
}

export function usePracticeLink(): string {
  const [n] = usePracticeNumber();
  return link(MODULE, `/practice/${n}/code`);
}

/** Three things to do while my partner's half is still to come. Practice is always the first. */
export function useWaitingWays(yesterday: string | null): Way[] {
  const { items } = useInbox();
  const practice = usePracticeLink();
  const neighbours = useNeighbours();
  return useMemo(() => {
    const turn = items
      .filter((i) => i.kind === 'turn' && i.readAt === null && i.link && i.feature.startsWith('word-') && i.feature !== MODULE)
      .sort((a, b) => a.at - b.at)[0];
    const near = (id: string, label: string): Way[] =>
      neighbours.filter((n) => n.id === id && n.id !== turn?.feature).map((n) => ({ ...n, label }));
    return threeWays([
      { id: 'practice', label: 'Practice tide', hint: 'Three fresh puzzles, just for you', href: practice, icon: '🏖️' },
      ...(turn?.link ? [{ id: 'turn', label: turn.title, href: turn.link, icon: '🎲' }] : []),
      ...near('word-anemone', "Today's Anemone"),
      ...near('word-kelp-code', 'Crack a Kelp Code'),
      ...(yesterday ? [{ id: 'yesterday', label: "Yesterday's shoreline", href: link(MODULE, `/shore/${yesterday}`), icon: '🐚' }] : []),
      { id: 'archive', label: 'Browse the archive', href: link(MODULE, '/archive'), icon: '📖' },
    ]);
  }, [items, practice, neighbours, yesterday]);
}
