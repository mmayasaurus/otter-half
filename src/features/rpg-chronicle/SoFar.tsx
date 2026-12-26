// So Far: the story in about twenty seconds (spec 3.2).
import { useMemo, useState, type JSX } from 'react';
import { BookOpen, ChevronRight, Dices, Feather, Sprout, Waypoints } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useCollection, useMe } from '@/core/sdk';
import { Button, Card, cx, EmptyState, ListRow, Skeleton } from '@/core/ui';
import { FrayMascot, NpcPortrait } from '@/kits/rpg-art-world';
import { COLLECTIONS, rpgLinks, useCodex, useCounters, useYarn } from '@/kits/rpg-save';
import { RpgNotice } from '@/kits/rpg-ui';
import { KindGlyph, upper } from './bits';
import { say } from './content/strings';
import { facts } from './logic/facts';
import { composeRecap, type CardKind } from './logic/recap';
import { chapterPath, entryPath, resolveEntry } from './logic/resolve';
import { within } from './logic/seen';
import { chaptersSoFar, useAsked, useAtMost, useBook } from './sources';
import { SEEN, useSeen } from './useSeen';
import { markShown, turnTo, useStill, wasShown } from './visit';

const NEWEST = 200;
/** How long a page that is on this phone waits for what the other one may have added. */
const ASK_MS = 1500;
const CARD_ICON: Record<CardKind, JSX.Element> = {
  choice: <Waypoints size={22} aria-hidden="true" />, roll: <Dices size={22} aria-hidden="true" />, setback: <Sprout size={22} aria-hidden="true" />,
  fray: <FrayMascot mood="proud" size={32} decorative still />,
};

/** Dabble, who does not mind being tapped. The third time something is spilled, and it stays until the page is left. */
function Dabble({ expression }: { expression: 'pleased' | 'moved' }): JSX.Element {
  const [taps, setTaps] = useState(0);
  return (
    <>
      <button
        type="button" className="chron-dabble" aria-label={say('sofar.dabble')}
        onClick={() => { setTaps((n) => n + 1); if (taps < 3) { if (taps === 2) sfx.noise(500, 0.2, { q: 2, volume: 0.6 }); else sfx.play('tap'); haptics.light(); } }}
      >
        <span key={taps} className={taps > 0 ? 'chron-hop' : undefined}><NpcPortrait npcId="dabble" expression={taps === 2 ? 'plain' : expression} size={64} decorative /></span>
      </button>
      {taps >= 3 && (
        <svg className="chron-blot" viewBox="0 0 60 44" width="60" height="44" role="img" aria-label={say('sofar.blot')}>
          <path d="M9 19C11 8 23 11 29 6c7-5 18 0 17 8 0 6 9 6 7 14-2 7-11 3-15 7-6 6-15 5-18-1-3-4-13-4-11-15z" /><circle cx="54" cy="9" r="3" /><circle cx="6" cy="37" r="2.4" />
        </svg>
      )}
    </>
  );
}

export function SoFar(): JSX.Element {
  const nav = useNav();
  const meId = useMe().id;
  const still = useStill();
  const entries = useYarn({ limit: NEWEST });
  const list = useMemo(() => entries.map(facts), [entries]);
  const ats = useMemo(() => list.map((f) => f.at), [list]);
  const yarnBusy = useCollection(COLLECTIONS.yarn).loading;
  const seenBusy = useCollection(SEEN).loading;
  const asked = useAtMost(useAsked(COLLECTIONS.yarn, SEEN), ASK_MS);
  const ready = asked && !yarnBusy && !seenBusy;
  const seen = useSeen(ats, ready);
  const { window: page } = seen;
  const quiet = page?.state === 'quiet';

  const mine = useMemo(() => (page ? list.filter((f) => within(f.at, page)) : []), [list, page]);
  const chapterIds = useMemo(() => [...new Set(mine.map((f) => f.chapterId).filter(Boolean))], [mine]);
  const book = useBook(chapterIds);
  const recap = useMemo(
    () => (page ? composeRecap(mine, { me: meId, partner: book.partnerId, names: book.names, set: page.state }) : null), [mine, page, meId, book.partnerId, book.names],
  );
  const [all, setAll] = useState(false);
  const pageKey = page ? `sofar.${page.from}.${page.to}` : '';
  const [fresh] = useState(() => new Set<string>());
  if (pageKey && !wasShown(pageKey)) fresh.add(pageKey);

  if (!ready || (ats.length > 0 && !page)) return <RpgNotice kind="loading" />;
  if (!page || !recap) {
    const hub = rpgLinks.parse(rpgLinks.hub());
    return (
      <EmptyState
        icon="🧶" title={say('empty.title')} body={say('empty.body')}
        action={hub && <Button onClick={() => nav.open(hub.moduleId, hub.rest)}>{say('empty.button')}</Button>}
      />
    );
  }

  const appear = fresh.has(pageKey) && !still && !all;
  const big = recap.tale.some((l) => l.f.kind === 'line.tied' || l.f.kind === 'star.named');
  const newest = book.campaign?.chapterId;
  const turn = (): void => {
    seen.read();
    if (!newest) return;
    turnTo(page);
    sfx.play('flip', { volume: 0.6 });
    haptics.light();
    nav.go(chapterPath(newest));
  };
  return (
    <div className={cx('flex flex-col gap-5', !still && 'chron-open')} data-testid="sofar" data-state={page.state} onAnimationEnd={() => markShown(pageKey)}>
      {seen.more && (
        <button type="button" className="chron-pill" onClick={() => { seen.addMore(); setAll(false); sfx.play('pop'); }}>
          <Feather size={18} aria-hidden="true" />{say('sofar.pill')}
        </button>
      )}
      <Card as="section" className="chron-page relative" padded="lg">
        <h2 className="font-display text-xl leading-tight font-semibold">{say(quiet ? 'sofar.quiet' : 'sofar.title')}</h2>
        <div className="mt-3 flex items-center gap-3">
          <Dabble expression={big ? 'moved' : 'pleased'} />
          <p className="chron-said min-w-0 flex-1 leading-snug" data-testid="opener">{recap.opener}</p>
        </div>
        {!book.settled ? <div className="mt-4 flex flex-col gap-3"><Skeleton variant="text" lines={2} /><Skeleton variant="text" lines={2} /></div> : (
          <ul className="mt-3 flex flex-col" onPointerDown={() => setAll(true)} data-testid="tale">
            {recap.tale.map((l, i) => (
              <li key={l.f.id} className={cx(appear && 'chron-appear')} style={appear ? { animationDelay: `${120 * (i + 1)}ms` } : undefined}>
                <button type="button" className="chron-line" onClick={() => nav.go(l.f.chapterId ? entryPath(l.f.chapterId, l.f.id) : '/c')}>
                  <KindGlyph kind={l.f.kind} size={34} />
                  <span className="min-w-0 flex-1 leading-snug wrap-anywhere">{l.text}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {recap.cards.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="px-1 font-display text-lg font-semibold">{say('sofar.cards')}</h2>
          <Card padded={false} data-testid="cards">
            {recap.cards.map((c) => (
              <ListRow
                key={c.kind} clamp={false} title={say(`card.${c.kind}`)} chevron onClick={() => nav.go(resolveEntry(c.f))}
                subtitle={book.settled ? c.text : <Skeleton variant="text" />} leading={<span className="chron-sign" style={{ width: 40, height: 40 }}>{CARD_ICON[c.kind]}</span>}
              />
            ))}
          </Card>
        </section>
      )}

      <div className="flex flex-col gap-2">
        <Button block size="lg" onClick={turn} icon={BookOpen}>{say('sofar.turn')}</Button>
        {quiet && <Button block variant="ghost" onClick={() => { seen.read(); nav.go(resolveEntry(recap.tale[0]!.f)); }}>{say('sofar.again')}</Button>}
      </div>
      <Shelves />
    </div>
  );
}

function Shelves(): JSX.Element {
  const nav = useNav();
  const book = useBook(NONE);
  const splices = Object.keys(useCodex('splice')).length;
  const settled = useCounters()['rpg.settled'] ?? 0;
  const chapter = chaptersSoFar(book.campaign, book.index).at(-1);
  const links = [
    ...(chapter ? [{ path: chapterPath(chapter.id), text: say(chapter.title ? 'shelf.chapter' : 'shelf.chapter.plain', { n: chapter.index, title: chapter.title }), push: true }] : []),
    { path: '/splices', text: say('shelf.splices', { n: splices }), push: false }, { path: '/settled', text: say('shelf.settled', { n: settled }), push: false },
  ];
  return (
    <section>
      <h2 className="px-1 font-display text-lg font-semibold">{say('sofar.shelves')}</h2>
      <ul>
        {links.map((l) => (
          <li key={l.path}>
            <button type="button" className="chron-shelf" onClick={() => nav.go(l.path, { replace: !l.push })}>
              <span className="min-w-0 flex-1 wrap-anywhere">{upper(l.text)}</span><ChevronRight size={18} aria-hidden="true" className="text-ink-3" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
const NONE: readonly string[] = [];
