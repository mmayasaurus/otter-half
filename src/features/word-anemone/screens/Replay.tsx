// A past ring, just for you: nothing leaves this phone.
import { useMemo, useState } from 'react';
import { useNav } from '@/core/nav';
import { useDoc, useSpace } from '@/core/sdk';
import { Badge, Button, Card, EmptyState, Section, confirmDialog } from '@/core/ui';
import { useRaftDay } from '@/kits/word-duo-kit';
import { DAILY_COLL, dailyKey } from '../config';
import { copy } from '../data/copy';
import { PlayBoard } from '../components/PlayBoard';
import type { SheetName } from '../components/PlayBoard';
import { DictionaryTrouble, RingFrame, RingSkeleton, longDate } from '../components/parts';
import { useBoard } from '../hooks/useBoard';
import { useReplayFound } from '../hooks/useFound';
import { useFirstDay } from '../hooks/useFirstDay';
import { usePeople } from '../hooks/usePeople';
import { useSolved, useWords } from '../hooks/useWords';
import type { Words } from '../hooks/useWords';
import { unfound } from '../logic/day';
import { isDayKey, makePayload, payloadFor, puzzleOf } from '../logic/ring';
import type { DayKey, RingPayload } from '../types';

const NOTHING = (): void => undefined;

/** Has this day had a ring yet, on this Raft? */
export function useDayExists(dayKey: DayKey): 'past' | 'today' | 'no' | 'unsure' {
  const day = useRaftDay();
  const { first, loading } = useFirstDay();
  if (!isDayKey(dayKey) || dayKey > day.dayKey) return 'no';
  if (dayKey < first) return loading ? 'unsure' : 'no';
  return dayKey === day.dayKey ? 'today' : 'past';
}

/** The ring of a past day: the stored one, or the one it would have been. */
export function usePastRing(dayKey: DayKey, words: Words, wanted: boolean): { ring: RingPayload | null; stored: boolean; loading: boolean } {
  const space = useSpace();
  const { data, loading } = useDoc<{ payload?: RingPayload }>(DAILY_COLL, wanted ? dailyKey(dayKey) : null);
  const saved = data?.payload ?? null;
  const made = useMemo(
    () => (wanted && !loading && !saved && words.core ? makePayload(words.core, space.id, dayKey) : null),
    [wanted, loading, saved, words.core, space.id, dayKey],
  );
  return { ring: saved ?? made, stored: saved !== null, loading: loading || (!saved && !made) };
}

export function Replay({ dayKey }: { dayKey: DayKey }) {
  const nav = useNav();
  const words = useWords();
  const exists = useDayExists(dayKey);
  const { ring } = usePastRing(dayKey, words, exists === 'past');
  if (exists === 'unsure') return <RingFrame><RingSkeleton /></RingFrame>;
  if (exists !== 'past') {
    return (
      <RingFrame>
        <EmptyState icon="🐚" title={copy.noDayTitle} body={copy.noDayBody} action={<Button onClick={() => nav.go('/', { replace: true })}>{copy.todaysRing}</Button>} />
      </RingFrame>
    );
  }
  const subtitle = longDate(dayKey);
  if (words.status === 'error') return <RingFrame subtitle={subtitle}><DictionaryTrouble retry={words.retry} /></RingFrame>;
  if (!ring) return <RingFrame subtitle={subtitle}><RingSkeleton /></RingFrame>;
  return <ReplayBoard key={dayKey} dayKey={dayKey} letters={ring.letters} words={words} />;
}

function ReplayBoard({ dayKey, letters, words }: { dayKey: DayKey; letters: string; words: Words }) {
  const nav = useNav();
  const people = usePeople();
  const [sheet, setSheet] = useState<SheetName>(null);
  const store = useReplayFound(dayKey, letters);
  const solved = useSolved(words.core, letters);
  // A private round is measured by this phone's own list, so that it can always be filled.
  const max = useMemo(() => (words.core ? payloadFor(words.core, puzzleOf(letters), 0).maxScore : 0), [words.core, letters]);
  const board = useBoard({ ringKey: `r.${dayKey}`, letters, max, joint: null, store, words, solved, people });
  const left = solved ? unfound(solved.required, new Set(store.finds.map((f) => f.w))) : [];

  return (
    <PlayBoard
      board={board}
      subtitle={longDate(dayKey)}
      solo
      sheet={sheet}
      onSheet={setSheet}
      onSoundings={NOTHING}
      crownLine={copy.crowned}
      top={<Badge tone="primary" className="self-start">{copy.practiceChip}</Badge>}
      menu={[
        {
          label: copy.startOver,
          onSelect: () => {
            void confirmDialog({ title: `${copy.startOver}?`, body: copy.startOverBody, confirmLabel: copy.startOver }).then((yes) => {
              if (yes) store.startOver();
            });
          },
        },
        !store.shown && {
          label: copy.showLeft,
          onSelect: () => {
            void confirmDialog({ title: `${copy.showLeft}?`, body: copy.showLeftBody, confirmLabel: copy.showLeft }).then((yes) => {
              if (yes) store.showLeft();
            });
          },
        },
        { label: copy.archiveTitle, onSelect: () => nav.go('/archive') },
      ]}
    >
      {store.shown && (
        <Section title={copy.leftTitle}>
          <Card data-testid="left-words">
            {left.length === 0 ? <p className="text-ink-2">{copy.leftNone}</p> : <p className="leading-relaxed text-ink">{left.join(' · ')}</p>}
          </Card>
        </Section>
      )}
    </PlayBoard>
  );
}

