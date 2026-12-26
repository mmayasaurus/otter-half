// The swipe stage (spec 3.3, 4.4): my pile, matches as they happen, and the quiet place after my half is in.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { rng } from '@/core/gamekit';
import { useConnection } from '@/core/sdk';
import { Button, Card, ListRow, OtterAvatar, Sheet, Skeleton, Stack, confirmDialog, type Tone } from '@/core/ui';
import { WaveButton } from '@/kits/us-common-kit';
import { Clam, SwipeStack, useBlindMatch, type BlindMatch } from '@/kits/us-seal-kit';
import { MY_HALF, THEIR_HALF, lineFor } from '../copy';
import { noLabel } from '../content/meta';
import { castVote, lockHalf, pickRef, takeBack } from '../data';
import { useHistory, useSlip, useWorld } from '../hooks';
import { standing } from '../logic/deal';
import { hasHalf } from '../logic/moves';
import { titleKey } from '../logic/options';
import { LOCK_DELAY_MS, VOTES, type OptId, type Pick } from '../types';
import { useAct } from '../useAct';
import { SeeSaw } from './SeeSaw';

export function SwipeStage({ pick }: { pick: Pick }): ReactElement {
  const { me, partner } = useWorld();
  const mine = useMemo(() => rng(`${pick.id}:${me.id}`).shuffle(pick.order), [pick.id, pick.order, me.id]);
  const main = useBlindMatch(VOTES, pick.id, mine);
  const near = useBlindMatch(VOTES, `${pick.id}-near`, mine);
  const { loading } = useSlip(pick.id);
  if (!partner) return <p className="text-center text-ink-2">This one takes two. It'll be here when your partner joins.</p>;
  if (!main.ready || !near.ready || loading) return <Skeleton variant="card" height={420} />;
  return hasHalf(pick, 'swipe', me.id)
    ? <HalfIn pick={pick} main={main} near={near} order={mine} />
    : <Pile pick={pick} main={main} near={near} order={mine} />;
}

const BANDS: Tone[] = ['accent', 'cove', 'shell', 'together', 'pearl', 'play', 'adventure'];
const BAND_CLASS: Record<string, string> = {
  accent: 'bg-accent-soft', cove: 'bg-cove-soft', shell: 'bg-shell-soft', together: 'bg-together-soft', pearl: 'bg-pearl-soft', play: 'bg-play-soft', adventure: 'bg-adventure-soft',
};

function Pile({ pick, main, near, order }: { pick: Pick; main: BlindMatch; near: BlindMatch; order: OptId[] }): ReactElement {
  const { me, partner, today } = useWorld();
  const history = useHistory();
  const [lastId, setLastId] = useState<OptId>();
  const [back, setBack] = useState<OptId>(); // a card I took back: the pile is not over while it lies there
  const [startedEmpty] = useState(main.queue.length === 0);
  const empty = main.queue.length === 0 && back === undefined;
  const lastMatched = lastId !== undefined && main.matches.includes(lastId);
  const title = (id: OptId): string => pick.options[id]?.title ?? '';
  const known = main.matches.length + Object.keys(main.myVotes).filter((id) => !main.matches.includes(id) && main.myVotes[id] !== 'later').length;

  const latest = useRef({ main, near, empty });
  useEffect(() => {
    latest.current = { main, near, empty };
  });
  const lock = useCallback(() => {
    const now = latest.current;
    lockHalf(pick.id, me.id, now.main, now.near);
  }, [pick.id, me.id]);
  // Four seconds to think again. Leaving counts at once, and so does coming back to a pile that was already done.
  useEffect(() => {
    if (!empty) return;
    if (startedEmpty) return lock();
    const timer = setTimeout(() => {
      sfx.play('place');
      haptics.light();
      lock();
    }, LOCK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [empty, startedEmpty, lock]);
  useEffect(() => () => {
    if (latest.current.empty) lock();
  }, [lock]);

  const first = lastId === undefined && known === 0;
  return (
    <Stack gap={3}>
      {hasHalf(pick, 'swipe', partner?.id) && (
        <p className="up-pop flex items-center justify-center gap-2 text-sm font-semibold text-ink-2">
          <OtterAvatar look={partner?.otter} size={32} mood="excited" />{lineFor(THEIR_HALF, pick.id, partner?.name)}
        </p>
      )}
      <MatchBanner pick={pick} main={main} />
      <div className="flex items-center justify-center gap-1.5" role="img" aria-label={`${Math.min(known + (empty ? 0 : 1), order.length)} of ${order.length}`}>
        {order.map((id, i) => <span key={id} className={`h-2 rounded-pill transition-all ${i < known ? 'w-2 bg-primary' : i === known && !empty ? 'w-5 bg-primary' : 'w-2 bg-line-strong opacity-50'}`} />)}
      </div>
      <div className="up-pile" data-banner={main.newMatches.length > 0 || undefined}>
        <SwipeStack<OptId>
          cards={main.queue} keyOf={self} describe={title}
          labels={{ yes: 'Yes', later: 'Maybe', no: noLabel(pick.deckId) }}
          onVote={(id, v) => {
            setLastId(id);
            setBack(undefined);
            castVote(pick.id, me.id, main, id, v === 'later' ? 'maybe' : v);
          }}
          onUndo={lastMatched ? undefined : (id) => {
            setBack(id);
            takeBack(pick.id, me.id, main, id);
          }}
          emptyState={<HalfDone />}
          renderCard={(id) => {
            const o = pick.options[id];
            const past = o && (o.src ? history.bySrc.get(o.src) : history.byTitle.get(titleKey(o.title)));
            return (
              <div className="up-card">
                <div className={`up-card-top ${BAND_CLASS[BANDS[pick.order.indexOf(id) % BANDS.length]!]}`}>
                  <span className="text-[72px] leading-none drop-shadow-sm" aria-hidden="true">{o?.emoji ?? pick.emoji}</span>
                  {standing(past, today) === 'favourite' && <span className="absolute right-3 top-3 rounded-pill bg-surface px-3 py-1 text-sm font-bold text-ink shadow-card">Old favourite</span>}
                </div>
                <div className="flex flex-[1_1_44%] flex-col justify-center gap-1.5 px-5 pb-5 pt-2 text-center">
                  <h2 className="font-display text-2xl font-semibold leading-tight text-balance [overflow-wrap:anywhere]">{o?.title}</h2>
                  {o?.hint && <p className="text-ink-2 text-pretty">{o.hint}</p>}
                </div>
              </div>
            );
          }}
        />
      </div>
      {first && <p className="text-center text-sm text-ink-2">Maybes stay tucked away unless you're both open to it.</p>}
    </Stack>
  );
}
const self = (id: OptId): string => id;

function HalfDone(): ReactElement {
  const { me } = useWorld();
  return (
    <div className="grid w-full max-w-64 justify-items-center gap-3 text-center" role="status">
      <OtterAvatar look={me.otter} size={96} mood="happy" />
      <p className="font-display text-2xl font-semibold">That's your half.</p>
      <p className="text-ink-2">Change your mind about the last one?</p>
      <span className="up-bar w-full" aria-hidden="true"><i style={{ animationDuration: `${LOCK_DELAY_MS}ms` }} /></span>
    </div>
  );
}

/** Stays until somebody answers it. The pile underneath stays usable. */
function MatchBanner({ pick, main }: { pick: Pick; main: BlindMatch }): ReactElement | null {
  const { me, partner } = useWorld();
  const { busy, run } = useAct(pick.id);
  const [choosing, setChoosing] = useState(false);
  const { newMatches, matches } = main;
  const count = newMatches.length;
  const seen = useRef(count);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (count > seen.current) {
      sfx.play('match');
      haptics.success();
      celebrate('hearts', { origin: box.current ?? undefined, power: 0.5, count: 14 });
    }
    seen.current = count;
  }, [count]);
  if (count === 0) return null;
  const title = (id: OptId): string => pick.options[id]?.title ?? '';
  const settle = (id: OptId): void => void run({ type: 'match', id, matches });
  return (
    <div ref={box} className="up-pop rounded-card border-2 border-together bg-together-soft p-3 shadow-card">
      <div className="flex items-center gap-2">
        <span className="flex shrink-0 -space-x-2" aria-hidden="true"><OtterAvatar look={me.otter} size={38} mood="love" /><OtterAvatar look={partner?.otter} size={38} mood="love" /></span>
        <p className="min-w-0 flex-1 font-bold leading-snug" role="status">{matches.length > 1 ? `You both said yes to ${matches.length}.` : `You both said yes: ${title(matches[0]!)}`}</p>
      </div>
      {choosing && matches.length > 1 ? (
        <div className="mt-2 grid gap-2">
          {matches.map((id) => <Button key={id} size="sm" variant="secondary" disabled={busy} onClick={() => settle(id)}>{pick.options[id]?.emoji} {title(id)}</Button>)}
          <Button size="sm" variant="ghost" onClick={() => { setChoosing(false); main.ackMatches(); }}>Keep swiping</Button>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" className="flex-1" loading={busy} onClick={() => (matches.length > 1 ? setChoosing(true) : settle(matches[0]!))}>That'll do</Button>
          <Button size="sm" variant="ghost" className="flex-1" onClick={() => main.ackMatches()}>Keep swiping</Button>
        </div>
      )}
    </div>
  );
}

function HalfIn({ pick, main, near, order }: { pick: Pick; main: BlindMatch; near: BlindMatch; order: OptId[] }): ReactElement {
  const { me, partner } = useWorld();
  const { busy, run } = useAct(pick.id);
  const [choosing, setChoosing] = useState(false);
  const theirs = hasHalf(pick, 'swipe', partner?.id);
  if (theirs) return <Counting />;
  const name = partner?.name ?? 'your partner';
  const title = (id: OptId): string => pick.options[id]?.title ?? '';
  const yeses = order.filter((id) => main.myVotes[id] === 'yes' || main.matches.includes(id));
  const open = order.filter((id) => near.myVotes[id] === 'yes' || near.matches.includes(id));
  const mine = yeses.length ? yeses : open.length ? open : order;
  const solo = async (id: OptId): Promise<void> => {
    setChoosing(false);
    if (await confirmDialog({ title: `Go with ${title(id)} for you both?`, body: `${name} will see that you went ahead.`, confirmLabel: 'Go with it', icon: pick.options[id]?.emoji })) await run({ type: 'solo', id });
  };
  return (
    <Stack gap={5}>
      <HalfClams line={lineFor(MY_HALF, pick.id, name)} />
      {main.matches.length > 0 && (
        <Stack gap={2}>
          {main.matches.map((id) => (
            <Card key={id} tone="together">
              <p className="text-sm font-semibold">You both said yes</p>
              <div className="mt-1 flex items-center gap-3"><span className="text-3xl" aria-hidden="true">{pick.options[id]?.emoji}</span><span className="min-w-0 flex-1 font-display text-xl font-semibold leading-tight">{title(id)}</span>
                <Button size="sm" loading={busy} onClick={() => void run({ type: 'match', id, matches: main.matches })}>That'll do</Button></div>
            </Card>
          ))}
        </Stack>
      )}
      <div className="grid gap-2">
        <Button block variant="secondary" disabled={busy} onClick={() => setChoosing(true)}>Go ahead with one of mine</Button>
        <div className="flex justify-center"><WaveButton about={pickRef(pick)} presets={['paw-tap']} variant="ghost" /></div>
      </div>
      <Sheet open={choosing} onClose={() => setChoosing(false)} title="Go ahead with one of mine" description={yeses.length ? 'The ones you said yes to.' : open.length ? 'No yeses, so here are your maybes.' : 'Any of them, then.'}>
        <Stack gap={1}>{mine.map((id) => <ListRow key={id} leading={pick.options[id]?.emoji ?? pick.emoji} title={title(id)} clamp={false} onClick={() => void solo(id)} />)}</Stack>
      </Sheet>
    </Stack>
  );
}

/** Two clams on the sand: mine is shut, theirs has all the time in the world. */
export function HalfClams({ line, live = 'Your half is in.' }: { line: string; live?: string }): ReactElement {
  const { me, partner } = useWorld();
  return (
    <div className="grid justify-items-center gap-3 pt-2 text-center">
      <SeeSaw size={64} tipped="me" mood="happy" />
      <div className="flex items-end justify-center gap-5">
        <span className="grid justify-items-center gap-1 text-sm font-semibold text-ink-2"><Clam color={me.color} state="sealed" size={92} label="" />Yours</span>
        <span className="grid justify-items-center gap-1 text-sm font-semibold text-ink-2"><Clam color={partner?.color ?? 'var(--oh-line-strong)'} state="dim" size={92} label="" />{partner?.name}</span>
      </div>
      <p className="font-display text-xl font-semibold text-balance">{line}</p>
      <span className="sr-only" role="status">{live}</span>
    </div>
  );
}

export function Counting(): ReactElement {
  const { online } = useConnection();
  return (
    <div className="grid justify-items-center gap-4 pt-8 text-center" role="status">
      <SeeSaw />
      <p className="font-display text-2xl font-semibold">Counting the paws…</p>
      {!online && <p className="text-ink-2">Both halves are in. The answer surfaces once you're back in range.</p>}
    </div>
  );
}
