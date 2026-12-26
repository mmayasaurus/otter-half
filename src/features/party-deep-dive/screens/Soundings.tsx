import { useEffect, useMemo, useRef, useState } from 'react';
import { Heart, MessageCircleHeart, Trash2, Waves } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now, useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { Avatar, Button, Card, confirmDialog, EmptyState, formatDay, Menu, Screen, Skeleton, toast } from '@/core/ui';
import { surfacingDeck, useDeck } from '@/kits/party-deck-kit';
import { useStoryQueue } from '@/kits/party-play-kit';
import { DepthBadge, FilterChips } from '@/kits/party-stage-kit';
import { forgetExchange, MODULE } from '../data';
import { deepDeck, isSurfacingId } from '../deck';
import { useCardTexts, useExchanges } from '../hooks';
import type { Exchange } from '../logic/history';
import { storyTextOf } from '../parts/RevealView';

type Filter = 'all' | 'hearted' | '1' | '2' | '3' | '4';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'hearted', label: 'Hearted' }, { id: '1', label: 'Splash' }, { id: '2', label: 'Wade' }, { id: '3', label: 'Swim' }, { id: '4', label: 'Dive' },
];
const PAGE = 60;

export function Soundings() {
  const nav = useNav();
  const { exchanges, loading } = useExchanges();
  const deck = useDeck(deepDeck);
  const closers = useDeck(surfacingDeck);
  const [filter, setFilter] = useState<Filter>('all');
  const [shown, setShown] = useState(PAGE);
  const hearted = (id: string): boolean => (isSurfacingId(id) ? closers : deck).hearts.mine.has(id);

  // A session stays together, newest first; inside it the cards read in the order they were dealt.
  const kept = useMemo(() => {
    const list = exchanges.filter((e) => e.kept);
    const newest = new Map<string, number>();
    for (const e of list) newest.set(e.sessionId, Math.max(newest.get(e.sessionId) ?? 0, e.at));
    return list.sort((a, b) => (a.sessionId === b.sessionId ? a.slot - b.slot
      : newest.get(b.sessionId)! - newest.get(a.sessionId)! || (a.sessionId < b.sessionId ? -1 : 1)));
  }, [exchanges]);
  const list = kept.filter((e) => filter === 'all' || (filter === 'hearted' ? hearted(e.cardId) : e.depth === Number(filter)));
  const page = list.slice(0, shown);
  const { texts, ready } = useCardTexts(page.map((e) => e.cardId));

  const end = useRef<HTMLDivElement>(null);
  const more = list.length > shown;
  useEffect(() => {
    const el = end.current;
    if (!el || !more) return undefined;
    const watch = new IntersectionObserver((seen) => { if (seen.some((s) => s.isIntersecting)) setShown((n) => n + PAGE); }, { rootMargin: '600px' });
    watch.observe(el);
    return () => watch.disconnect();
  }, [more, shown]);

  return (
    <Screen title="Soundings" subtitle="What you've said down here." back={() => nav.back()}>
      {loading && exchanges.length === 0 ? <Skeleton variant="card" /> : kept.length === 0 ? (
        <EmptyState icon="🐚" title="Nothing down here yet." body="Typed answers from your dives collect here." action={<Button onClick={() => nav.go('/')}>Back to Deep Dive</Button>} />
      ) : (
        <div className="flex flex-col gap-4">
          <FilterChips<Filter> single options={FILTERS} value={[filter]} onChange={([f]) => { setFilter(f ?? 'all'); setShown(PAGE); }} />
          {list.length === 0 ? <EmptyState compact icon="🫧" title="Nothing under this one yet." /> : null}
          <ul className="flex flex-col gap-3">
            {page.map((e, i) => (
              <li key={e.key} className="dd-lazy -mx-2 -mb-2 px-2 pb-2">
                {page[i - 1]?.sessionId !== e.sessionId ? <h2 className="mb-2 mt-1 text-lg">{formatDay(e.at, now())}</h2> : null}
                <Row e={e} text={texts.get(e.cardId)} ready={ready} hearted={hearted(e.cardId)}
                  onHeart={(on) => void (isSurfacingId(e.cardId) ? closers : deck).heart(e.cardId, on)} />
              </li>
            ))}
          </ul>
          {more ? <div ref={end} role="status" aria-label="Fetching more"><Skeleton variant="card" /></div> : null}
        </div>
      )}
    </Screen>
  );
}

function Row({ e, text, ready, hearted, onHeart }: { e: Exchange; text: string | undefined; ready: boolean; hearted: boolean; onHeart: (on: boolean) => void }) {
  const me = useMe();
  const partner = usePartner();
  const stories = useStoryQueue();
  // Deep words, and words whose card one of us has put away, are not for a passing glance.
  const covered = e.needsKeep || (ready && text === undefined);
  const [open, setOpen] = useState(false);

  const later = (): void => {
    stories.add(storyTextOf(e, text ?? ''), { moduleId: MODULE, ...(partner ? { owedBy: partner.id } : {}) })
      .then(() => toast('Saved for later.'), () => toast('Your list of stories is full. Tell a few first.'));
  };
  const forget = async (): Promise<void> => {
    const sure = await confirmDialog({ title: 'Forget this exchange for both of you?', body: 'Both answers are gone for good.', confirmLabel: 'Forget this', danger: true });
    if (sure) await forgetExchange(Object.values(e.answers).map((a) => a.docId));
  };
  const people = [me, partner].filter((m): m is Member => m !== null && e.answers[m.id] !== undefined);

  return (
    <Card data-exchange={e.key}>
      <div className="flex items-start justify-between gap-2">
        <DepthBadge depth={e.depth} />
        <span className="-mr-2 -mt-2">
          <Menu label="Exchange options" items={[
            text !== undefined && { label: 'Tell me later', icon: Waves, onSelect: later },
            text !== undefined && { label: hearted ? 'Take my heart back' : 'Heart this card', icon: Heart, onSelect: () => onHeart(!hearted) },
            { label: 'Forget this', icon: Trash2, danger: true, onSelect: () => void forget() },
          ]} />
        </span>
      </div>
      <p className="mt-1 font-display text-lg font-semibold leading-snug">{text ?? (ready ? "A card that's resting" : '…')}</p>
      {covered && !open ? (
        <Button variant="secondary" size="sm" className="mt-3" aria-expanded={false} onClick={() => setOpen(true)}>Tap to open</Button>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          {people.map((m) => {
            const a = e.answers[m.id]!;
            return (
              <div key={m.id} className="flex gap-2.5 border-l-4 pl-3" style={{ borderColor: m.color }}>
                <Avatar member={m} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold leading-tight">{m.name}</p>
                  {a.kind === 'aloud'
                    ? <span className="mt-1 inline-flex items-center gap-1.5 rounded-pill bg-surface-2 px-3 py-1 text-sm font-bold"><MessageCircleHeart aria-hidden="true" size={15} className="text-primary" />Said out loud</span>
                    : <p className="whitespace-pre-line leading-snug [overflow-wrap:anywhere]">{a.text}</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
