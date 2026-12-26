// The log (spec 3.5): what you two decided, how, and when.
import { useMemo, useState, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Button, Card, Chip, EmptyState, ListRow, Menu, Screen, Section, Skeleton, Stack, formatDate, toast } from '@/core/ui';
import { deckMeta } from '../content/meta';
import { removePick, unremovePick } from '../data';
import { usePicks, useSets } from '../hooks';
import { HOW_GLYPH, howLabel } from '../logic/lines';
import { Face } from '../parts/Face';
import type { Pick } from '../types';

const PAGE = 60;
const month = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

export function Log(): ReactElement {
  const nav = useNav();
  const { picks, loading } = usePicks();
  const { sets } = useSets();
  const [filter, setFilter] = useState('all');
  const [pages, setPages] = useState(1);
  const decided = useMemo(() => picks.filter((p) => p.status === 'decided' && p.result && !p.deletedAt).sort((a, b) => b.result!.at - a.result!.at), [picks]);
  const filters = useMemo(() => {
    const decks = [...new Set(decided.flatMap((p) => (p.deckId && !p.setId ? [p.deckId] : [])))].flatMap((id) => {
      const d = deckMeta(id);
      return d ? [{ id: `deck:${id}`, label: d.title, emoji: d.emoji }] : [];
    });
    const usuals = sets.filter((s) => decided.some((p) => p.setId === s.id)).map((s) => ({ id: `set:${s.id}`, label: s.name, emoji: s.emoji }));
    return [...decks, ...usuals];
  }, [decided, sets]);
  const rows = decided.filter((p) => filter === 'all' || (filter.startsWith('deck:') ? !p.setId && p.deckId === filter.slice(5) : p.setId === filter.slice(4)));
  const shown = rows.slice(0, pages * PAGE);
  const months: { name: string; picks: Pick[] }[] = [];
  for (const p of shown) {
    const name = month.format(p.result!.at);
    if (months.at(-1)?.name !== name) months.push({ name, picks: [] });
    months.at(-1)!.picks.push(p);
  }
  const remove = (p: Pick): void => {
    removePick(p.id);
    toast('Removed from the log, for both of you.', { icon: '🫙', action: { label: 'Undo', onClick: () => unremovePick(p.id) } });
  };

  return (
    <Screen title="The log" subtitle={decided.length ? `${decided.length} decided` : undefined}>
      {loading ? <Stack gap={2}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={64} />)}</Stack> : decided.length === 0 ? (
        <EmptyState icon="⚖️" title="Nothing decided yet" body="Dinner's a good place to start." action={<Button onClick={() => nav.go('/new/deck/food')}>What's for dinner?</Button>} />
      ) : (
        <Stack gap={5}>
          {filters.length > 0 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
              <Chip selected={filter === 'all'} onClick={() => setFilter('all')}>All</Chip>
              {filters.map((f) => <Chip key={f.id} icon={f.emoji} selected={filter === f.id} onClick={() => { setFilter(f.id); setPages(1); }}>{f.label}</Chip>)}
            </div>
          )}
          {months.map((m) => (
            <Section key={m.name} title={m.name}>
              <Card padded={false}>
                {m.picks.map((p) => {
                  const won = p.options[p.result!.winner];
                  const how = howLabel(p);
                  return (
                    <div key={p.id} className="flex items-center border-b border-line last:border-0 [content-visibility:auto] [contain-intrinsic-size:auto_76px]">
                      <ListRow className="min-w-0 flex-1" clamp={false} chevron={false} leading={<Face option={won} size="sm" />} title={won?.title ?? p.question} onClick={() => nav.go(`/pick/${p.id}`)}
                        subtitle={<><span className="block">{p.question}</span><span className="block text-sm"><span aria-hidden="true">{HOW_GLYPH[how]} </span>{how} · {formatDate(p.result!.at)}{(p.redoneBy || p.redoOf) && ' · asked again'}</span></>} />
                      <Menu label={`More for ${won?.title ?? p.question}`} items={[
                        { label: 'Ask again', onSelect: () => nav.go(`/new/again/${p.id}`) },
                        !!p.redoneBy && { label: 'See what came of it', onSelect: () => nav.go(`/pick/${p.redoneBy}`) },
                        { label: 'Remove from the log', danger: true, onSelect: () => remove(p) },
                      ]} />
                    </div>
                  );
                })}
              </Card>
            </Section>
          ))}
          {rows.length > shown.length && <Button variant="secondary" onClick={() => setPages((n) => n + 1)}>Show earlier ones</Button>}
        </Stack>
      )}
    </Screen>
  );
}
