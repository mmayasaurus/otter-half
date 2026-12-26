// The frame both kinds of Compass page share: header with search, filter state in the URL, the feature sheet
// (also from ?sheet=), and the flat results view while a filter or a query is on.
import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode, type UIEvent } from 'react';
import { Search } from 'lucide-react';
import { useMutualSwitch } from '@/core/consent';
import { Button, EmptyState, Screen, Section, Skeleton, TextField, toast, type Tone } from '@/core/ui';
import { FeatureSheet } from './FeatureSheet';
import { FilterChips, SeaBanner, SurpriseButton, TileGrid } from './parts';
import { groupByShelf } from './filter';
import { useVisible } from './features';
import { SheetContext, type OpenSheet } from './open';
import { PILLARS, PILLAR_ORDER, SHELVES } from './shelves';
import { useFavorites, useFeatures, useSuggestions } from './stores';
import { t } from './strings';
import { tokensOf } from './search';
import type { HubFeature, Pillar } from './types';
import { useHubQuery } from './url';

const SEARCH_DELAY_MS = 120;

function SearchField({ value, onChange }: { value: string; onChange: (q: string) => void }): ReactElement {
  const [text, setText] = useState(value);
  const sent = useRef(value);
  useEffect(() => {
    if (value === sent.current) return; // our own write coming back: keep what is being typed
    sent.current = value;
    setText(value);
  }, [value]);
  useEffect(() => {
    if (text.trim() === sent.current) return;
    const timer = window.setTimeout(() => {
      sent.current = text.trim();
      onChange(text.trim());
    }, text.trim() ? SEARCH_DELAY_MS : 0); // clearing takes effect at once
    return () => window.clearTimeout(timer);
  }, [text, onChange]);
  return (
    <TextField
      label={t('search.label')} hideLabel type="search" enterKeyHint="search" autoComplete="off" placeholder={t('search.placeholder')}
      // One clear button, the kit's; the browser would add its own.
      className="[&_input::-webkit-search-cancel-button]:hidden"
      leading={Search} clearable value={text} onChange={setText}
    />
  );
}

interface Group {
  title: string;
  items: HubFeature[];
}

function Results({ hits, within, query, onClear }: { hits: HubFeature[]; within?: Pillar; query: string; onClear: () => void }): ReactElement {
  const { ours, ids } = useFavorites();
  const ideas = useSuggestions({ pillar: within, limit: 3 });
  const searching = tokensOf(query).length > 0;
  const n = hits.length;

  let groups: Group[];
  if (!searching) groups = groupByShelf(hits, ours, ids).map((g) => ({ title: SHELVES[g.shelf].label, items: g.items }));
  else if (within) {
    groups = [
      { title: PILLARS[within].title, items: hits.filter((f) => f.pillar === within) },
      { title: t('search.elsewhere'), items: hits.filter((f) => f.pillar !== within) },
    ];
  } else groups = PILLAR_ORDER.map((p) => ({ title: PILLARS[p].title, items: hits.filter((f) => f.pillar === p) }));

  return (
    <>
      <p className={n === 0 ? 'sr-only' : 'font-bold text-ink-2'} aria-live="polite">
        {n === 1 ? t('count.fit.one') : t('count.fit', { n })}
      </p>
      {n === 0 && (
        <>
          <EmptyState
            icon="🔭" title={searching ? t('search.none.title') : t('filter.none.title')} body={searching ? t('search.none.body') : t('filter.none.body')}
            action={<Button variant="secondary" onClick={onClear}>{t(searching ? 'btn.clearSearch' : 'btn.clear')}</Button>}
          />
          {ideas.length > 0 && (
            <Section title={t('filter.ideas')}>
              <TileGrid ids={ideas.map((f) => f.id)} />
            </Section>
          )}
        </>
      )}
      {groups.filter((g) => g.items.length > 0).map((g) => (
        <Section key={g.title} title={g.title}>
          <TileGrid ids={g.items.map((f) => f.id)} />
        </Section>
      ))}
    </>
  );
}

/** Opens `?sheet=<id>` once and takes it out of the address, so Back leaves the page instead of reopening it. */
function useArrivingSheet(open: OpenSheet): void {
  const [{ sheet, invite }, set] = useHubQuery();
  const { features, ready } = useVisible();
  const spicyReady = useMutualSwitch('tier.spicy').ready;
  useEffect(() => {
    if (!sheet || !ready) return;
    const known = features.some((f) => f.id === sheet);
    const arrive = (): void => {
      set({ sheet: null, invite: null });
      if (known) open(sheet, invite ?? undefined);
      else toast(t('toast.unknown.body'));
    };
    if (known || spicyReady) {
      arrive();
      return;
    }
    // The switch may still be loading; give it a moment before calling the id unknown.
    const timer = window.setTimeout(arrive, 1500);
    return () => window.clearTimeout(timer);
  }, [sheet, invite, ready, spicyReady, features, set, open]);
}

export interface HubPageProps {
  title: string;
  subtitle: string;
  tone: Tone;
  pillar?: Pillar;
  actions?: ReactNode;
  /** Shown under the header while nothing is filtered. */
  top?: ReactNode;
  onBodyScroll?: (e: UIEvent<HTMLDivElement>) => void;
  children: ReactNode;
}

export function HubPage({ title, subtitle, tone, pillar, actions, top, onBodyScroll, children }: HubPageProps): ReactElement {
  const [{ chips, q }, setQuery] = useHubQuery();
  const { ready } = useVisible();
  const [sheet, setSheet] = useState<{ id: string; invite?: string } | null>(null);
  const openSheet = useCallback<OpenSheet>((id, invite) => setSheet({ id, invite }), []);
  useArrivingSheet(openSheet);

  const searching = tokensOf(q).length > 0;
  const filtering = searching || chips.length > 0;
  // A search looks past the pillar ("Elsewhere on the Raft"); chips alone stay inside it.
  const hits = useFeatures({ pillar: searching ? undefined : pillar, chips, query: searching ? q : undefined });
  const latest = useRef(setQuery);
  latest.current = setQuery;
  const search = useCallback((next: string) => latest.current({ q: next }), []);

  return (
    <SheetContext.Provider value={openSheet}>
      <Screen title={title} subtitle={subtitle} back={false} tone={tone} actions={actions} onBodyScroll={onBodyScroll} headerExtra={<SearchField value={q} onChange={search} />}>
        <div className="flex flex-col gap-6 pb-8 [&>section]:mt-0">
          {!filtering && top}
          <SeaBanner within={pillar} only={chips.includes('sea')} onOnly={(on) => setQuery({ chips: on ? [...chips, 'sea'] : chips.filter((c) => c !== 'sea') })} />
          <FilterChips value={chips} onChange={(next) => setQuery({ chips: next })} within={pillar} />
          {!ready ? (
            <div className="grid grid-cols-2 gap-3" aria-label={t('hub.unready.title')}>
              {[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="card" height={116} />)}
            </div>
          ) : filtering ? (
            <>
              <Results hits={hits} within={pillar} query={q} onClear={() => setQuery({ chips: [], q: '' })} />
              <SurpriseButton pool={{ pillar, chips, query: searching ? q : undefined }} />
            </>
          ) : (
            children
          )}
        </div>
      </Screen>
      {sheet && <FeatureSheet key={sheet.id} id={sheet.id} inviteId={sheet.invite} onClose={() => setSheet(null)} />}
    </SheetContext.Provider>
  );
}
