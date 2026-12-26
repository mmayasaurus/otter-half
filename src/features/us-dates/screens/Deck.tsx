// The Deck: a private handful of twelve at a time (spec 3.2, 4.2).
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactElement } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Heart } from 'lucide-react';
import { useNav } from '@/core/nav';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { Button, cx, EmptyState, IconButton, OtterAvatar, Screen } from '@/core/ui';
import { SwipeStack, type Vote } from '@/kits/us-seal-kit';
import { FilterChips, OfflineLine, toggled } from '../components/bits';
import { DateCardFace } from '../components/DateCardFace';
import { FILTER_LABEL, HANDFUL_END, MATCH, pickLine } from '../copy';
import { useDates } from '../context';
import { DECK_FILTERS, handful, type DeckFilter } from '../logic/deal';
import { openScouts } from '../logic/done';
import { SETTING } from '../store';
import type { Idea } from '../types';
import { MyYeses } from './MyYeses';

const keyOf = (c: Idea): string => c.id;
const describe = (c: Idea): string => c.title;
const LABELS = { yes: 'Yes', no: 'Not for us', later: 'Later' };
export const DECK_CHIPS = DECK_FILTERS.map((value) => ({ value, label: FILTER_LABEL[value] }));
const NO_CHIPS: DeckFilter[] = [];

export function Deck({ scout }: { scout: string | null }): ReactElement {
  const d = useDates();
  const { bm, cardOf, me, partnerName, scouts, cast, flush, deckMatches } = d;
  const nav = useNav();
  const [chips, setChips] = useMySetting<DeckFilter[]>(SETTING.deckFilter, NO_CHIPS);
  const [yeses, setYeses] = useState<'sealed' | 'passed' | null>(null);

  const floated = useMemo(() => {
    const open = openScouts(scouts, me.id, bm.queue);
    return new Set([...open.filter((s) => s.id === scout), ...open.filter((s) => s.id !== scout)].flatMap((s) => s.ids));
  }, [scouts, me.id, bm.queue, scout]);
  const deal = (on: readonly DeckFilter[]): Hand => {
    const ids = handful({ queue: bm.queue, scouted: [...floated], chips: on, cardOf });
    return { ids, ribboned: new Set(ids.filter((id) => floated.has(id))), voted: [], landed: 0 };
  };
  const [hand, setHand] = useState(() => deal(chips));
  const left = useMemo(() => hand.ids.filter((id) => !hand.voted.includes(id)).flatMap((id) => cardOf(id) ?? []), [hand, cardOf]);

  const toggle = (chip: DeckFilter): void => {
    const next = toggled(chips, chip);
    void setChips(next);
    setHand(deal(next));
  };
  const vote = (card: Idea, v: Vote): void => {
    cast(card.id, v);
    setHand((h) => ({ ...h, voted: [...h.voted, card.id] }));
  };
  const undo = (card: Idea): void => {
    bm.unvote(card.id);
    setHand((h) => ({ ...h, voted: h.voted.filter((id) => id !== card.id) }));
  };

  // Matches show themselves here while the Deck is open, without stopping the swiping.
  const [banner, setBanner] = useState<{ ids: string[]; n: number } | null>(null);
  useEffect(() => {
    const show = (ids: string[]): void => {
      celebrate('hearts', { count: 20, power: 0.8 });
      sfx.play('match');
      haptics.success();
      setBanner((b) => ({ ids, n: (b?.n ?? 0) + 1 }));
      setHand((h) => ({ ...h, landed: h.landed + ids.length }));
    };
    deckMatches.current = show;
    return () => {
      if (deckMatches.current === show) deckMatches.current = null;
    };
  }, [deckMatches]);
  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setBanner(null), 4000);
    return () => clearTimeout(timer);
  }, [banner]);
  useEffect(() => flush, [flush]);

  // My otter peeks over the pile and leans after the card.
  const [lean, setLean] = useState(0);
  const from = useRef<number | null>(null);
  const still = useReducedMotion();
  const follow = {
    onPointerDown: (e: PointerEvent) => { from.current = e.clientX; },
    onPointerMove: (e: PointerEvent) => { if (from.current !== null) setLean(Math.max(-1, Math.min(1, (e.clientX - from.current) / 90))); },
    onPointerUp: () => { from.current = null; setLean(0); },
    onPointerCancel: () => { from.current = null; setLean(0); },
  };
  const renderCard = useCallback((c: Idea) => <DateCardFace card={c} ribbon={hand.ribboned.has(c.id) ? `Scouted by ${partnerName}` : undefined} />, [hand.ribboned, partnerName]);

  return (
    <Screen
      title="The Deck" subtitle="Only mutual yeses are ever shown"
      actions={<IconButton label="My yeses" icon={Heart} variant="soft" onClick={() => setYeses('sealed')} />}
      headerExtra={<FilterChips label="Deal me" options={DECK_CHIPS} on={chips} onToggle={toggle} />}
    >
      <OfflineLine />
      <MatchBanner banner={banner} onOpen={(to) => nav.go(to)} />
      {hand.ids.length === 0 ? (
        bm.queue.length === 0 ? (
          <EmptyState icon={<OtterAvatar look={me.otter} size={96} mood="happy" />} title="You've seen the whole deck."
            body="New ideas arrive with updates. Meanwhile, make one up."
            action={<div className="flex flex-col gap-2"><Button onClick={() => nav.go('/new')}>We made this up</Button><Button variant="ghost" onClick={() => setYeses('passed')}>Second look</Button></div>} />
        ) : (
          <EmptyState icon="🃏" title="Nothing in the deck fits those chips." body="Loosen one?"
            action={<Button onClick={() => { void setChips([]); setHand(deal([])); }}>Clear chips</Button>} />
        )
      ) : (
        <div className="flex flex-col items-center">
          <ol aria-label={`Handful: ${hand.voted.length} of ${hand.ids.length} looked at`} className="flex gap-1.5">
            {hand.ids.map((id, i) => <li key={id} aria-hidden="true" className={cx('size-2 rounded-pill transition-colors duration-200', i < hand.voted.length ? 'bg-tone' : 'bg-line-strong/50')} />)}
          </ol>
          <div className="relative mt-12 w-full" style={{ maxWidth: 'min(340px, max(248px, calc((100dvh - 440px) * 0.75)))' }} {...follow}>
            {left.length > 0 && (
              <div aria-hidden="true" className="absolute -top-11 left-1/2 -z-0 transition-transform duration-150"
                style={{ transform: `translateX(calc(-50% + ${still ? 0 : lean * 10}px)) rotate(${still ? 0 : lean * 5}deg)` }}>
                <OtterAvatar look={me.otter} size={64} mood="happy" />
              </div>
            )}
            <div className="relative">
              <SwipeStack<Idea> cards={left} keyOf={keyOf} describe={describe} renderCard={renderCard} labels={LABELS} onVote={vote} onUndo={undo}
                emptyState={<HandfulEnd seed={hand.ids.join()} landed={hand.landed} more={bm.queue.length > 0} onMore={() => setHand(deal(chips))} onDone={() => nav.go('/', { replace: true })} />} />
            </div>
          </div>
        </div>
      )}
      <MyYeses tab={yeses} onTab={setYeses} onClose={() => setYeses(null)} />
    </Screen>
  );
}

interface Hand {
  ids: string[];
  ribboned: ReadonlySet<string>;
  voted: string[];
  /** new in the pile since these were dealt */
  landed: number;
}

function HandfulEnd({ seed, landed, more, onMore, onDone }: { seed: string; landed: number; more: boolean; onMore(): void; onDone(): void }): ReactElement {
  const { me } = useDates();
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4 rounded-card border border-dashed border-line-strong bg-surface p-5 text-center">
      <OtterAvatar look={me.otter} size={84} mood="happy" />
      <h2 className="font-display text-2xl leading-tight font-semibold text-balance">{pickLine(HANDFUL_END, seed)}</h2>
      {landed > 0 && <p className="font-semibold text-together">{landed} new in your Yes pile</p>}
      <div className="flex w-full flex-col gap-2">
        {more && <Button block onClick={onMore}>Deal 12 more</Button>}
        <Button block variant={more ? 'ghost' : 'primary'} onClick={onDone}>Done for now</Button>
      </div>
    </div>
  );
}

function MatchBanner({ banner, onOpen }: { banner: { ids: string[]; n: number } | null; onOpen(to: string): void }): ReactElement {
  const { titleOf } = useDates();
  const still = useReducedMotion();
  const id = banner?.ids[banner.ids.length - 1];
  const line = !banner || !id ? '' : banner.ids.length === 1 ? pickLine(MATCH, id, { title: titleOf(id) }) : `${banner.ids.length} new in your Yes pile`;
  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">{banner ? banner.ids.map((x) => `You both said yes to ${titleOf(x)}.`).join(' ') : ''}</p>
      <div className="sticky top-1 z-20 h-0">
        <AnimatePresence>
          {banner && id && (
            <motion.div key={banner.n} initial={still ? { opacity: 0 } : { y: -70, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={still ? { opacity: 0 } : { y: -50, opacity: 0 }} transition={{ duration: 0.24 }}
              className="flex items-center gap-2 rounded-card bg-together py-2 pr-2 pl-4 text-together-ink shadow-pop" data-testid="match-banner">
              <Heart size={18} fill="currentColor" aria-hidden="true" className="shrink-0" />
              <span className="min-w-0 flex-1 text-sm leading-snug font-bold text-balance">{line}</span>
              <button type="button" onClick={() => onOpen(banner.ids.length === 1 ? `/idea/${id}` : '/pile')} className="min-h-11 shrink-0 rounded-pill px-3 text-sm font-bold underline underline-offset-2">See it</button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
