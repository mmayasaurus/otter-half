// One title: its cover, where it stands, and the verdicts (spec 3.3).
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { Button, Card, EmptyState, Menu, OtterAvatar, Screen, cx, promptDialog, toast, type MenuItem } from '@/core/ui';
import { ReactionRow, ThreadButton, canHandoff, handoff } from '@/kits/us-common-kit';
import { useLosingEdit } from '@/kits/us-plan-kit';
import { SETTING, backToWant, goAgain, notFinished, putBack, recommend, sawItem, share, start, takeDown } from '../actions';
import { AddSheet } from '../components/AddSheet';
import { Cover } from '../components/Cover';
import { FinishSheet, letDrift } from '../components/FinishSheet';
import { RecAnswers } from '../components/RecAnswers';
import { VerdictArea } from '../components/Verdict';
import { Glasses, KeenPaws, KeenToggle, MoodChips, isMine, partnerName, pileOf } from '../components/parts';
import { KINDS, ottersInWords } from '../copy';
import { canRecommend, drifted, recommendations } from '../logic/items';
import { readVerdict } from '../logic/verdict';
import { ITEMS, itemRef, pairIdOf } from '../refs';
import { OfflineLine, monthName, openedPair, useShelf } from '../shelf';
import type { Item } from '../types';

export function ItemScreen({ id }: { id: string }): ReactElement {
  const { byId, removed, loading } = useShelf();
  const nav = useNav();
  const item = byId.get(id);
  if (item) return <Present item={item} />;
  return (
    <Screen title="The Shelf">
      {!loading && (
        <EmptyState icon="🧺" title="This one came off the shelf" body={removed.has(id) ? `${removed.get(id)?.title} rests in the drawer for a while.` : undefined}
          action={<div className="flex flex-wrap justify-center gap-2">
            {removed.has(id) && <Button onClick={() => putBack(id)}>Put it back</Button>}
            <Button variant="secondary" onClick={() => nav.go('/')}>Back to the shelf</Button>
          </div>} />
      )}
    </Screen>
  );
}

function Present({ item }: { item: Item }): ReactElement {
  const shelf = useShelf();
  const { me, partner, items, nights } = shelf;
  const nav = useNav();
  const [editing, setEditing] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [away, setAway] = useState(false);
  const [ends, setEnds] = useState(nav.query.get('end') === '1' ? 1 : 0);
  const mine = isMine(item, shelf);
  const state = shelf.stateOf(item);
  const pair = shelf.pairs.get(pairIdOf(item));
  const ref = itemRef(item);

  // Being here answers every note about it, also one that arrives now.
  const theirsIn = pair?.theirs !== undefined;
  const latest = useRef({ shelf, item, nights });
  latest.current = { shelf, item, nights };
  useEffect(() => sawItem(latest.current.shelf, latest.current.item, latest.current.nights), [item.id, item.round, theirsIn]);
  // "The end" is for the finish just now, not for the next visit.
  const { go } = nav;
  const ended = nav.query.get('end') === '1';
  useEffect(() => { if (ended) go(`/item/${item.id}`, { replace: true }); }, [ended, go, item.id]);
  useEffect(() => {
    if (!away) return;
    const timer = setTimeout(() => setAway(false), 620);
    return () => clearTimeout(timer);
  }, [away]);

  const letGo = (): void => { setAway(true); letDrift(item); };
  const remove = (): void => {
    takeDown(shelf, item);
    toast(`${item.title} is off the shelf.`, { action: { label: 'Undo', onClick: () => putBack(item.id) } });
    nav.go('/', { replace: true });
  };
  const suggest = async (): Promise<void> => {
    const line = await promptDialog({ title: `Recommend it to ${partnerName(shelf)}`, label: 'Why them?', placeholder: 'It has your kind of lighthouse', maxLength: 100, required: false, confirmLabel: 'Recommend', cancelLabel: 'Not now' });
    if (line === null) return;
    recommend(shelf, item, line);
    toast(`Recommended to ${partnerName(shelf)}.`, { icon: '🎁' });
  };
  // Once either of us could have read the other's verdict, the finish stands.
  const sealedShut = !pair || (pair.status !== 'both' && pair.status !== 'revealed' && !pair.mine?.openToPartner && pair.theirs?.body === undefined);
  const menu: (MenuItem | 'divider' | false)[] = [
    mine && { label: 'Edit', icon: '✏️', onSelect: () => setEditing(true) },
    canRecommend(item, items, me.id, partner?.id ?? null) && { label: `Recommend to ${partnerName(shelf)}`, icon: '🎁', onSelect: () => void suggest() },
    partner !== null && item.who === me.id && { label: `Share it with ${partner.name}`, icon: '🤝', onSelect: () => { share(item); toast("It's for both of you now."); } },
    mine && state === 'done' && { label: 'Go again', icon: '🔁', onSelect: () => { goAgain(shelf, item); sfx.play('place'); toast('Back on top of the pile.'); } },
    mine && item.outcome === 'finished' && sealedShut && { label: 'Not finished after all', icon: '⏪', onSelect: () => notFinished(item) },
    canHandoff('us-chat', 'compose') && partner !== null && { label: 'Send to Chat', icon: '💬', onSelect: () => handoff({ to: 'us-chat', action: 'compose', draft: { share: ref } }) },
    mine && state !== 'done' && { label: 'Let it drift off', icon: '🌊', onSelect: letGo },
    mine && 'divider',
    mine && { label: 'Take it down', icon: '🧺', danger: true, onSelect: remove },
  ];
  const watching = state === 'going' && partner !== null && item.who !== me.id;

  return (
    <Screen title={KINDS[item.kind].label} actions={menu.some(Boolean) && <Menu label="More" items={menu} />}>
      <div className="flex flex-col gap-5 pb-6">
        <OfflineLine />
        <header className="flex flex-col items-center gap-3 text-center">
          <div className="relative flex items-end justify-center" style={{ perspective: '600px' }}>
            <span className={cx('relative block', away && 'sh-off')} data-hero>
              <Cover title={item.title} kind={item.kind} size={132} />
              {ends > 0 && <span key={ends} aria-hidden="true" className="sh-curtain border-2 border-line bg-surface font-display text-2xl font-bold text-ink shadow-pop">The end</span>}
            </span>
            {watching && <span className="relative -mb-1 -ml-3 block" aria-hidden="true"><OtterAvatar look={partner.otter} size={64} mood="happy" /><Glasses size={38} /></span>}
          </div>
          <div className="min-w-0 max-w-full">
            <h2 className="font-display text-2xl leading-tight font-bold text-balance break-words text-ink">{item.title}</h2>
            <p className="mt-1 text-ink-2">{KINDS[item.kind].label} · {pileOf(item, shelf)} · put up by {item.by === me.id ? 'you' : partner?.id === item.by ? partner.name : 'your partner'}</p>
            <Clash id={item.id} field="title" />
          </div>
          {(item.from || item.note) && (
            <div className="max-w-full text-ink">
              {item.from && <p className="break-words">{/[.!?…]$/.test(item.from) ? item.from : `From ${item.from}`}</p>}
              {item.note && <p className="break-words whitespace-pre-line text-ink-2">{item.note}</p>}
            </div>
          )}
          <Clash id={item.id} field="note" />
          <MoodChips item={item} className="justify-center" />
        </header>

        {mine ? <StateBlock item={item} onFinish={() => setFinishing(true)} /> : <OnTheirPile item={item} />}
        {(state === 'done' || Object.keys(item.doneBy ?? {}).length > 0) && !drifted(item) && <VerdictArea key={pairIdOf(item)} item={item} />}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <ReactionRow target={ref} />
          <ThreadButton target={ref} />
        </div>
        <LastTime item={item} />
      </div>
      <AddSheet open={editing} onClose={() => setEditing(false)} editing={item} />
      <FinishSheet item={finishing ? item : null} onClose={() => setFinishing(false)} onFinished={() => setEnds((n) => n + 1)} onDrift={letGo} />
    </Screen>
  );
}

/** Both of us rewrote the same words: the version that lost is one tap away. */
function Clash({ id, field }: { id: string; field: 'title' | 'note' }): ReactElement | null {
  const shelf = useShelf();
  const { losing, restore, dismiss } = useLosingEdit(ITEMS, id, field);
  if (!losing) return null;
  const failed = (e: unknown): void => console.warn('us-shelf: settling a clash did not go through', e);
  return (
    <Card tone="shell" padded="sm" className="mt-2 flex flex-col gap-2 text-left">
      <p className="text-sm text-ink">{losing.mine ? 'You' : partnerName(shelf)} had also written “<span className="break-words">{losing.text}</span>”.</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => { restore().catch(failed); }}>Use that one</Button>
        <Button size="sm" variant="ghost" onClick={() => { dismiss().catch(failed); }}>Leave it</Button>
      </div>
    </Card>
  );
}

function StateBlock({ item, onFinish }: { item: Item; onFinish(): void }): ReactElement | null {
  const shelf = useShelf();
  const { me, partner, today } = shelf;
  const shared = item.who === 'both';
  switch (shelf.stateOf(item)) {
    case 'want':
      return (
        <Block>
          <Button block size="lg" onClick={() => { start(item); sfx.play('place'); haptics.light(); }}>Start it</Button>
          <Button block variant="secondary" onClick={onFinish}>{shared && partner ? "We've" : "I've"} {KINDS[item.kind].already} this already</Button>
          {shared && <div className="flex items-center justify-center gap-3"><KeenToggle item={item} wide /><KeenPaws item={item} /></div>}
        </Block>
      );
    case 'going': {
      const iAmDone = item.doneBy?.[me.id] !== undefined;
      const theyAreDone = shared && partner !== null && item.doneBy?.[partner.id] !== undefined;
      return (
        <Block>
          {iAmDone && partner && <p className="text-center text-ink">You're done. {partner.name}'s still on it.</p>}
          {theyAreDone && <p className="text-center text-ink">{partnerName(shelf)}'s finished. No spoilers, promise.</p>}
          {!iAmDone && !theyAreDone && <p className="text-center font-semibold text-tone">{KINDS[item.kind].going} now</p>}
          {!iAmDone && <Button block size="lg" onClick={onFinish}>Finished it</Button>}
          {!iAmDone && !theyAreDone && <Button variant="ghost" onClick={() => backToWant(item)}>Back to Want</Button>}
        </Block>
      );
    }
    case 'done':
      return drifted(item) ? (
        <Block>
          <p className="text-center text-ink">Drifted off{item.driftedDay ? ` in ${monthName(item.driftedDay, today)}` : ''}. No hard feelings.</p>
          <Button variant="secondary" className="self-center" onClick={() => { goAgain(shelf, item); sfx.play('place'); }}>Give it another go</Button>
        </Block>
      ) : null;
  }
}
const Block = ({ children }: { children: ReactNode }): ReactElement => <div className="flex flex-col gap-2.5">{children}</div>;

/** Theirs to decide about; mine to read, and to answer when it was meant for me. */
function OnTheirPile({ item }: { item: Item }): ReactElement | null {
  const shelf = useShelf();
  const [hushed] = useMySetting<string[]>(SETTING.hushedRecs, []);
  if (!recommendations([item, ...shelf.items.filter((i) => i.id !== item.id)], shelf.me.id, hushed).some((i) => i.id === item.id)) return null;
  return (
    <Card tone="shell" className="flex flex-col gap-3">
      <div><h2 className="font-display text-lg font-semibold text-ink">{partnerName(shelf)} thinks you'd like this</h2>{item.rec?.line && <p className="break-words text-ink">“{item.rec.line}”</p>}</div>
      <RecAnswers item={item} />
    </Card>
  );
}

/** One line for every earlier time through. */
function LastTime({ item }: { item: Item }): ReactElement | null {
  const { pairs, me, partner, today } = useShelf();
  const rounds = Object.entries(item.past ?? {}).map(([r, p]) => ({ r: Number(r), ...p })).filter((p) => p.r < item.round).sort((a, b) => b.r - a.r);
  if (rounds.length === 0) return null;
  return (
    <section aria-labelledby="sh-last">
      <h2 id="sh-last" className="mb-2 font-display text-lg font-semibold text-ink">Last time</h2>
      <ul className="flex flex-col gap-2">
        {rounds.map((p) => {
          const pair = pairs.get(pairIdOf(item, p.r));
          const both = openedPair(pair);
          const own = item.who === 'both' ? null : readVerdict(item.who === me.id ? pair?.mine?.body : pair?.theirs?.body);
          const say = p.outcome === 'drifted' ? 'Drifted off'
            : both ? `You: ${ottersInWords(both.mine.otters)}. ${partner?.name ?? 'Your partner'}: ${ottersInWords(both.theirs.otters)}.`
              : own ? ottersInWords(own.otters) : pair?.mine || pair?.theirs ? 'Still sealed in the clams' : 'No verdicts';
          return <li key={p.r} className="flex flex-wrap justify-between gap-x-4 rounded-control bg-surface-2/60 px-3 py-2 text-ink" data-past={p.r}><span className="font-semibold">{p.day ? monthName(p.day, today) : 'Some time ago'}</span><span className="text-ink-2">{say}</span></li>;
        })}
      </ul>
    </section>
  );
}
