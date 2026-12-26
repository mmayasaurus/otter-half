// Tide Question — opened pairs, to reread and search.
import { useDeferredValue, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { Star } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, Card, Chip, EmptyState, Row, Screen, Stack, TextField, formatDay } from '@/core/ui';
import { answerWords, isKept, monthName, searchDays, sideLine } from './logic';
import { PAGE_SIZE, dayPath } from './model';
import type { TideDay } from './model';
import { sidesOf } from './pairs';
import type { Sides } from './pairs';
import { useTide } from './tide';

type Filter = 'all' | 'kept' | 'in-person';
const FILTERS: readonly (readonly [Filter, string])[] = [['all', 'All'], ['kept', 'Kept'], ['in-person', 'In person']];
interface Entry { day: TideDay; sides: Sides; text: string }

const inPerson = ({ day, sides }: Entry): boolean =>
  Object.values(day.answered).some((m) => m?.inPerson) || sides.mine.body?.form === 'in-person' || sides.theirs.body?.form === 'in-person';

export function History(): ReactElement {
  const { shelves, pairs, say, names } = useTide();
  const nav = useNav();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [shown, setShown] = useState(PAGE_SIZE);
  const asked = useDeferredValue(query);

  const all = useMemo<Entry[]>(
    () => shelves.history.map((day) => ({ day, sides: sidesOf(pairs, day.day, day.promptId), text: say(day.promptText) })),
    [shelves.history, pairs, say],
  );
  const found = useMemo(() => {
    const kept = all.filter((e) => (filter === 'kept' ? isKept(e.day) : filter === 'in-person' ? inPerson(e) : true));
    return searchDays(kept, asked, ({ day, sides, text }) =>
      [text, formatDay(day.day), monthName(day.day), day.day.slice(0, 4), answerWords(sides.mine.body, names.mine), answerWords(sides.theirs.body, names.theirs)].join(' '));
  }, [all, filter, asked, names]);

  if (all.length === 0) {
    return (
      <Screen title="Past questions">
        <EmptyState
          icon="🐚" title="Your first pair will land here" body="Answer today's question and it opens as soon as you've both tucked one in."
          action={<Button onClick={() => nav.go('/')}>Today's question</Button>}
        />
      </Screen>
    );
  }
  return (
    <Screen title="Past questions">
      <Stack gap={4}>
        <TextField label="Search questions" value={query} onChange={(v) => { setQuery(v); setShown(PAGE_SIZE); }} clearable placeholder="A word, a month…" autoComplete="off" />
        <Row gap={2} wrap>
          {FILTERS.map(([id, label]) => <Chip key={id} selected={filter === id} onClick={() => { setFilter(id); setShown(PAGE_SIZE); }}>{label}</Chip>)}
        </Row>
        {found.length === 0 ? (
          <EmptyState compact icon="🔎" title={query.trim() ? 'Nothing matches that. Try a word from the question.' : filter === 'kept' ? 'Pairs you star turn up here.' : 'Questions saved for in person turn up here.'} />
        ) : (
          <Card padded={false}><ul aria-label="Opened pairs">{found.slice(0, shown).map((e) => <PairRow key={e.day.day} entry={e} onOpen={() => nav.go(dayPath(e.day.day))} />)}</ul></Card>
        )}
        {found.length > shown && <Button block variant="ghost" onClick={() => setShown(shown + PAGE_SIZE)}>Show more</Button>}
      </Stack>
    </Screen>
  );
}

function PairRow({ entry: { day, sides, text }, onOpen }: { entry: Entry; onOpen(): void }): ReactElement {
  const { partnerName, names } = useTide();
  return (
    <li className="border-b border-line last:border-b-0">
      <button type="button" className="flex w-full flex-col gap-1.5 px-4 py-3 text-left" onClick={onOpen}>
        <span className="flex items-center gap-2 text-sm font-bold text-ink-2">
          {formatDay(day.day)}
          {isKept(day) && <Star size={16} role="img" aria-label="Kept" fill="currentColor" className="text-shell" />}
        </span>
        <span className="line-clamp-2 font-semibold text-ink [overflow-wrap:anywhere]">{text}</span>
        <Line name="You" text={sideLine(sides.mine.body, names.mine, 90)} />
        <Line name={partnerName} text={sideLine(sides.theirs.body, names.theirs, 90)} />
      </button>
    </li>
  );
}

function Line({ name, text }: { name: string; text: string }): ReactElement | null {
  if (!text) return null;
  return <span className="block w-full truncate text-sm text-ink-2"><span className="font-semibold">{name}:</span> {text}</span>;
}
