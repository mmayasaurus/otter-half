// /tin — every letter I have opened, to reread.
import { useMemo, useState, type ReactElement } from 'react';
import { Search } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, Card, Chip, EmptyState, ListRow, Menu, Screen, Section, Skeleton, TextField, formatDay, toast } from '@/core/ui';
import { sealErrorMessage } from '@/kits/us-seal-kit';
import { askToRemove, tellFirst } from './LetterView';
import { searchLetters, snippet } from './logic';
import { LIMITS, metaOf, routes, type Bottle } from './model';
import { MainTabs, Swatch } from './Paper';
import { keepLetter, unkeepLetter } from './store';
import { useKeptIds, useNotesLoading, useOpenedLetters, type Us } from './useNotes';

function LetterRow({ e, kept, us }: { e: Bottle; kept: boolean; us: Us }): ReactElement {
  const nav = useNav();
  const toggle = async (): Promise<void> => {
    try {
      if (kept) await unkeepLetter(e);
      else if ((await tellFirst(e, us.name)) && !(await keepLetter(e))) toast('This one stays in your tin.');
    } catch (err) {
      toast(sealErrorMessage(err), { tone: 'warn' });
    }
  };
  return (
    <div className="flex items-center border-b border-line pr-2 last:border-b-0" data-letter-row={e.id}>
      <div className="min-w-0 flex-1">
        <ListRow title={e.label} subtitle={snippet(e.body, 60)} leading={<Swatch paper={e.body?.paper} sticker={metaOf(e).st} />}
          trailing={<span className="text-sm text-ink-2">{formatDay(e.openedAt ?? e.createdAt)}</span>} chevron={false} onClick={() => nav.go(routes.note(e.id))} />
      </div>
      <Menu label={`More for “${e.label}”`} items={[
        { label: kept ? 'Unkeep' : 'Keep', onSelect: () => void toggle() },
        { label: 'Remove from my tin', danger: true, onSelect: () => void askToRemove(e) },
      ]} />
    </div>
  );
}

function Pile({ title, letters, keptIds, us }: { title?: string; letters: Bottle[]; keptIds: Set<string>; us: Us }): ReactElement {
  const [pages, setPages] = useState(1);
  const shown = letters.slice(0, pages * LIMITS.pageSize);
  return (
    <Section title={title}>
      <Card padded={false}>{shown.map((e) => <LetterRow key={e.id} e={e} kept={keptIds.has(e.id)} us={us} />)}</Card>
      {letters.length > shown.length && <Button variant="ghost" block onClick={() => setPages((p) => p + 1)}>Show more</Button>}
    </Section>
  );
}

export function Tin({ us }: { us: Us }): ReactElement {
  const letters = useOpenedLetters();
  const loading = useNotesLoading();
  const keptIds = useKeptIds();
  const [query, setQuery] = useState('');
  const [only, setOnly] = useState<'all' | 'kept'>('all');
  const found = useMemo(() => searchLetters(letters, query), [letters, query]);
  const kept = found.filter((e) => keptIds.has(e.id));
  const rest = only === 'kept' ? [] : found.filter((e) => !keptIds.has(e.id));
  const anyKept = letters.some((e) => keptIds.has(e.id));
  return (
    <Screen title="Bottle Notes" headerExtra={<MainTabs value="/tin" />}>
      {loading ? <Skeleton variant="card" height={240} /> : letters.length === 0 ? (
        <EmptyState icon="🫙" title="Your letter tin is empty" body="Every bottle you open is kept here to reread." />
      ) : (
        <div className="flex flex-col gap-4">
          <TextField label="Search your letters" type="search" leading={Search} clearable value={query} onChange={setQuery} autoComplete="off" />
          <div className="flex gap-2" role="group" aria-label="Show">
            <Chip selected={only === 'all'} onClick={() => setOnly('all')}>All</Chip>
            <Chip selected={only === 'kept'} onClick={() => setOnly('kept')}>Kept</Chip>
          </div>
          {kept.length > 0 && <Pile title="Kept" letters={kept} keptIds={keptIds} us={us} />}
          {rest.length > 0 && <Pile title={anyKept ? 'Tucked away' : undefined} letters={rest} keptIds={keptIds} us={us} />}
          {kept.length + rest.length === 0 && (
            <p className="py-8 text-center text-ink-2" role="status">{query.trim().length >= 2 ? 'Nothing matches that. Try a word from the letter.' : 'Letters you keep gather here. Tap Keep on one you love.'}</p>
          )}
        </div>
      )}
    </Screen>
  );
}
