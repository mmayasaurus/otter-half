// Comfort: private to whoever opens it (spec 3.6). Deck-kit owns the choices; this page explains and hosts them.
import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { Button, Card, ListRow, Screen, Section, Switch, cx } from '@/core/ui';
import { ComfortPanel, DeckProgress, PackShelf, useDeck, type Deck } from '@/kits/party-deck-kit';
import { useAvailableGames } from '@/kits/party-play-kit';
import { useSandbarDecks, type KnownDeck } from '../store/decks';
import { PREFS_HONOURED, useMyPartyPrefs } from '../store/notifyPrefs';
import { COMFORT, NOTIFY_ROWS } from '../strings';
import { OfflineChip } from '../ui/common';

export const WIDGET_COUNTS = 'party-sandbar.widgetCounts';

function DeckBody({ deck, onRetry }: { deck: Deck<unknown>; onRetry: () => void }) {
  const { status, retry } = useDeck(deck);
  if (status !== 'error') return null;
  return (
    <div className="flex items-center justify-between gap-3 px-4 pb-3" role="alert">
      <p className="text-sm text-ink-2">{COMFORT.deckError}</p>
      <Button size="sm" variant="secondary" onClick={() => { retry(); onRetry(); }}>{COMFORT.retry}</Button>
    </div>
  );
}

function DeckRow({ item, glyph, owner }: { item: KnownDeck; glyph: string; owner: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { deck } = item;
  return (
    <Card padded={false}>
      <div key={attempt} data-deck={deck.def.id}>
        <button type="button" aria-expanded={open} aria-controls={id} aria-label={COMFORT.deckToggle(deck.def.title)} onClick={() => setOpen((v) => !v)}
          className="flex min-h-16 w-full items-center gap-3 rounded-card px-4 py-3 text-left">
          <span aria-hidden="true" className="text-2xl">{glyph}</span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold text-ink">{deck.def.title}</span>
            <span className="block text-sm text-ink-2">{owner}</span>
          </span>
          <ChevronDown size={20} aria-hidden="true" className={cx('flex-none text-ink-2 transition-transform', open && 'rotate-180')} />
        </button>
        {!open && <div className="px-4 pb-4"><DeckProgress deck={deck} compact /></div>}
        <DeckBody deck={deck} onRetry={() => setAttempt((n) => n + 1)} />
        <div id={id} hidden={!open} className="px-4 pb-4">
          {open && <><DeckProgress deck={deck} /><div className="mt-3"><PackShelf deck={deck} /></div></>}
        </div>
      </div>
    </Card>
  );
}

function NotifySection() {
  const [prefs, set] = useMyPartyPrefs();
  return (
    <Section className="mt-7" title={COMFORT.notifyHeading} data-section="notify">
      <Card>{NOTIFY_ROWS.map((r) => <Switch key={r.key} label={r.label} description={r.help} value={prefs[r.key]} onChange={(on) => set(r.key, on)} />)}</Card>
      <p className="mt-2 text-sm text-ink-2">{COMFORT.notifyFooter}</p>
    </Section>
  );
}

function Explain({ glyph, title, children }: { glyph: string; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span aria-hidden="true" className="text-xl leading-7">{glyph}</span>
      <div className="min-w-0"><h3 className="text-base">{title}</h3><p className="mt-0.5 text-sm leading-relaxed text-ink-2">{children}</p></div>
    </div>
  );
}

export function Comfort() {
  const nav = useNav();
  const games = useAvailableGames();
  const { known, elsewhere } = useSandbarDecks();
  const [counts, setCounts] = useMySetting<boolean>(WIDGET_COUNTS, true);
  return (
    <Screen title={COMFORT.title} subtitle={COMFORT.subtitle} headerExtra={<OfflineChip />}>
      <Card variant="inset">
        <section aria-label={COMFORT.explainerHeading} className="flex flex-col gap-4" data-section="explainer">
          <Explain glyph="🪢" title={COMFORT.fencesTitle}>{COMFORT.fences}</Explain>
          <Explain glyph="🕯️" title={COMFORT.warmTitle}>{COMFORT.warm}</Explain>
          <Explain glyph="🤐" title={COMFORT.privateTitle}>{COMFORT.private}</Explain>
        </section>
      </Card>
      <div className="mt-6"><ComfortPanel /></div>
      {PREFS_HONOURED && <NotifySection />}
      <Section className="mt-7" title={COMFORT.decksHeading} description={COMFORT.decksBody} data-section="decks">
        <div className="flex flex-col gap-2.5">
          {known.map((d) => {
            const game = games.find((g) => g.id === d.moduleId);
            return <DeckRow key={d.deck.def.id} item={d} glyph={game?.glyph ?? '🃏'} owner={game?.title ?? COMFORT.shared} />;
          })}
        </div>
        {elsewhere.length > 0 && (
          <div className="mt-5" data-section="elsewhere">
            <h3 className="mb-2 text-base">{COMFORT.elsewhereHeading}</h3>
            <Card padded={false}>{elsewhere.map((g) => <ListRow key={g.id} leading={g.glyph} title={g.title} onClick={() => nav.open(g.id)} />)}</Card>
          </div>
        )}
      </Section>
      <Section className="mt-7" title={COMFORT.extrasHeading} data-section="extras">
        <Card padded={false}><ListRow leading="👋" title={COMFORT.welcome} subtitle={COMFORT.welcomeHint} onClick={() => nav.go('/intro')} /></Card>
        <div className="mt-2.5"><Card><Switch label={COMFORT.widget} description={COMFORT.widgetHint} value={counts} onChange={(on) => void setCounts(on)} /></Card></div>
      </Section>
    </Screen>
  );
}
