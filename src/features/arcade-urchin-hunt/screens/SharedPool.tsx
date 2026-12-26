// /pool/new/:size and /pool/:poolId — one pool, two otters, now or later.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Ellipsis } from 'lucide-react';
import { setPresence, now, useConnection, useDoc, useMe, usePartner } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { notify } from '@/core/services';
import { Avatar, Badge, Button, Card, Currency, EmptyState, IconButton, ListRow, PartnerGate, Screen, Sheet, Skeleton, confirmDialog, formatDuration, toast } from '@/core/ui';
import { ComfortPicker, newSeed } from '@/kits/arcade-kit';
import { AWAY_LINES, CLEAR_LINES, CLEAR_WITH_OUCH_LINES, TEXT, WASH_APART_LINE, WASH_LINES } from '../content/copy';
import { POOL_HOW_TO, describeComfort } from '../content/howto';
import { GAME, POOLS, type PoolDoc } from '../data/docs';
import { poolDoneKey, poolOpenKey } from '../data/settlePool';
import { fillPool, isPoolDoc, usePoolPresence, useSharedPool, type SharedPool as Shared } from '../data/usePool';
import { bothWoke, liveTideMs } from '../logic/log';
import { fillLine, pickLine } from '../logic/names';
import { ouchCount, unmarked } from '../logic/pool';
import { OUCH_LIMIT, RULES_VERSION, SIZE_NAMES, SPECS, type PoolSize } from '../logic/spec';
import { PawPads, PawsBar, TideClock, UrchinCount } from '../ui/Bits';
import { HowTo } from '../ui/HowTo';
import { PoolPlay } from '../ui/PoolPlay';
import { BoardSettings } from '../ui/Settings';
import { useTouch } from '../ui/people';

const TINT_MS = 3000;

function Frame({ title, subtitle, hud, menu, children }: { title: string; subtitle?: ReactNode; hud: ReactNode; menu?: (close: () => void) => ReactNode; children: ReactNode }) {
  const nav = useNav();
  const [open, setOpen] = useState<'menu' | 'how' | null>(null);
  return (
    <Screen
      title={title} subtitle={subtitle} tone="play" scroll={false} padded={false} back={() => nav.go('/pools', { replace: true })}
      actions={<IconButton label="Pool menu" icon={Ellipsis} onClick={() => setOpen('menu')} />}
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex h-11 flex-none items-center justify-between gap-3 border-b border-line px-4">{hud}</div>
        <div className="min-h-0 flex-1">{children}</div>
      </div>
      <Sheet open={open === 'menu'} onClose={() => setOpen(null)} title={title}>
        <div className="flex flex-col gap-3">
          <Card variant="flat" padded={false}><ListRow leading="📖" title="How to play" onClick={() => setOpen('how')} /></Card>
          <ComfortPicker gameId={GAME} describe={describeComfort} />
          <Card variant="flat"><BoardSettings /></Card>
          {menu?.(() => setOpen(null))}
        </div>
      </Sheet>
      <Sheet open={open === 'how'} onClose={() => setOpen(null)} title="How to play"><HowTo steps={POOL_HOW_TO} /></Sheet>
    </Screen>
  );
}

/** A covered board. Nothing is written until the first dip. */
export function NewPool({ size }: { size: PoolSize }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const touch = useTouch();
  const { inGame } = usePoolPresence();
  const [seed] = useState(newSeed);
  const busy = useRef(false);
  const spec = SPECS[size];
  const first = (cell: number): void => {
    if (busy.current) return;
    busy.current = true;
    fillPool(size, seed, cell, me, inGame, partner !== null).then(
      (id) => nav.go(`/pool/${id}`, { replace: true }),
      (error: unknown) => {
        busy.current = false;
        console.warn('urchin hunt: filling a pool failed', error);
        toast('That pool would not fill. Try again?', { tone: 'warn' });
      },
    );
  };
  return (
    <PartnerGate title="These pools fit two otters">
      <Frame title={`A new ${SIZE_NAMES[size]}`} hud={<><UrchinCount left={spec.urchins} /><PawPads ouches={0} limit={OUCH_LIMIT} /></>}>
        <PoolPlay
          title={SIZE_NAMES[size]} spec={spec} boardKey={`new-${seed}`} seed={seed} state={null} limit={OUCH_LIMIT} touch={touch} hints={touch.comfort === 'calm'}
          line={TEXT.firstDipShared} onFirst={first} onDip={() => undefined} onKelp={() => undefined}
        />
      </Frame>
    </PartnerGate>
  );
}

function EndCard({ pool, onAgain, onBack }: { pool: Shared; onAgain: () => void; onBack: () => void }) {
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const cleared = pool.status === 'cleared';
  const { done } = pool.pool;
  const apart = !cleared && pool.board !== null && bothWoke(pool.board, pool.moves);
  const seed = pool.pool.seed;
  const line = apart ? WASH_APART_LINE
    : fillLine(pickLine(cleared ? (pool.ouches > 0 ? CLEAR_WITH_OUCH_LINES : CLEAR_LINES) : WASH_LINES, seed, 'end'), { name: pool.name });
  const sum = pool.granted.reduce((t, g) => ({ shells: t.shells + g.shells, pearls: t.pearls + g.pearls }), { shells: 0, pearls: 0 });
  return (
    <Card data-testid="uh-end" data-outcome={pool.status} data-settled={done ? 'true' : 'false'}>
      <div className="flex flex-col gap-3 text-center">
        <p className="text-balance text-lg" data-testid="uh-end-line">{line}</p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="font-display text-2xl nums">{formatDuration(pool.tide, 'clock', 'floor')}</span>
          {done?.jointBest && <Badge tone="shell">Joint best</Badge>}
          {sum.shells > 0 && <Currency kind="shells" amount={sum.shells} signed size="sm" />}
          {sum.pearls > 0 && <Currency kind="pearls" amount={sum.pearls} signed size="sm" />}
        </div>
        <div className="flex items-center gap-2">
          <Avatar member={me} size={28} decorative />
          <PawsBar className="flex-1" mine={pool.share.mine} theirs={pool.share.theirs} colors={[me.color, partner?.color ?? 'var(--oh-ink-3)']} label="Paws in: who opened how much" />
          <Avatar member={partner} size={28} decorative />
        </div>
        {!done && !online && <p className="text-sm text-ink-2">It will be counted once you are back online.</p>}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onBack}>Back to pools</Button>
          <Button className="flex-1" onClick={onAgain}>Fill another</Button>
        </div>
      </div>
    </Card>
  );
}

function OpenPool({ doc }: { doc: Doc<PoolDoc> }) {
  const nav = useNav();
  const partner = usePartner();
  const touch = useTouch();
  const pool = useSharedPool(doc);
  const { online } = useConnection();
  const { inPool } = usePoolPresence();
  const me = useMe();
  const [sore, setSore] = useState(0);
  useEffect(() => {
    if (sore === 0) return undefined;
    const timer = setTimeout(() => setSore(0), 1400);
    return () => clearTimeout(timer);
  }, [sore]);
  const { id } = doc;
  const { size, seed, done } = pool.pool;
  const here = inPool === id;
  const old = pool.pool.rulesVersion !== RULES_VERSION && !done;
  const name = partner?.name ?? 'Your partner';

  useEffect(() => {
    setPresence({ uhPool: id });
    return () => setPresence({ uhPool: null });
  }, [id]);
  // I have seen it now. Only my own inbox: whoever fills a pool lands here at once, and the invitation must stay.
  const finished = !!done;
  useEffect(() => {
    void notify.clear(finished ? poolDoneKey(id) : poolOpenKey(id), { who: 'me' }).catch(() => undefined);
  }, [id, finished]);

  // While you were away: a tint and one line.
  const [tint, setTint] = useState<ReadonlySet<number> | null>(null);
  const { away } = pool;
  useEffect(() => {
    if (!away) return undefined;
    const { cells, kelp } = away;
    const slots = { partner: name, n: cells.length || kelp, k: kelp };
    const line = cells.length > 1 && kelp > 0 ? AWAY_LINES.both[0] : cells.length === 1 ? AWAY_LINES.openedOne[0]
      : cells.length > 1 ? pickLine(AWAY_LINES.opened, seed, cells.length) : AWAY_LINES.kelp[0];
    toast(fillLine(line, slots), { icon: '🐾', key: `uh-away-${id}` });
    setTint(new Set(cells));
    const timer = setTimeout(() => setTint(null), TINT_MS);
    return () => clearTimeout(timer);
  }, [away, id, name, seed]);

  const last = useMemo(() => {
    const move = pool.moves[pool.moves.length - 1];
    if (!move) return undefined;
    return { cell: typeof move.move.c === 'number' ? move.move.c : (move.move.c[0] ?? 0), who: move.by };
  }, [pool.moves]);
  const { moves } = pool;
  const read = useCallback(() => done?.tideMs ?? liveTideMs(moves, now()), [done, moves]);

  const drain = async (close: () => void): Promise<void> => {
    close();
    const sure = await confirmDialog({
      title: `Drain “${pool.name}”?`, body: 'It will be gone for you both.', confirmLabel: 'Drain this pool', cancelLabel: 'Keep it', danger: true,
    });
    if (!sure) return;
    const won = await pool.drain();
    if (won === 'offline') toast('Draining needs a connection. The pool is still here.', { tone: 'warn' });
    else if (won === 'mine') nav.go('/pools', { replace: true });
  };

  if (pool.loading) {
    return (
      <Screen title={pool.name} back={() => nav.go('/pools', { replace: true })} tone="play">
        <div aria-busy="true" aria-label="Loading the pool"><Skeleton className="mx-auto aspect-[4/5] w-full max-w-sm rounded-card" /></div>
      </Screen>
    );
  }
  const over = pool.status !== 'open';
  return (
    <Frame
      title={pool.name}
      subtitle={here ? `${name} is here` : SIZE_NAMES[size]}
      menu={over ? undefined : (close) => <Card variant="flat" padded={false}><ListRow leading="🪣" title="Drain this pool" onClick={() => void drain(close)} chevron={false} /></Card>}
      hud={(
        <>
          <TideClock read={read} running={!over} />
          <UrchinCount left={unmarked(pool.state)} />
          <PawPads ouches={ouchCount(pool.state)} limit={OUCH_LIMIT} />
          <span className="flex flex-none items-center gap-1" data-testid="uh-partner" data-here={here ? 'true' : 'false'}>
            <Avatar member={me} size={32} decorative mood={sore ? 'worried' : over && pool.status === 'cleared' ? 'excited' : 'calm'} />
            <Avatar member={partner} size={32} presence mood={over && pool.status === 'cleared' ? (here ? 'excited' : 'sleepy') : 'calm'} />
          </span>
        </>
      )}
    >
      <PoolPlay
        title={SIZE_NAMES[size]} spec={SPECS[size]} boardKey={id} seed={seed} state={pool.state} last={last} limit={OUCH_LIMIT}
        ending={pool.status === 'open' ? undefined : pool.status} frozen={old} touch={touch} hints={touch.comfort === 'calm'} tint={tint}
        line={old ? TEXT.olderPool : over ? null : !online ? TEXT.offlinePool : here ? `${name} is in the pool with you.` : 'Dip whenever you like. It keeps.'}
        onFirst={() => undefined} onDip={(c) => pool.append({ t: 'd', c })} onKelp={(c, on) => pool.append({ t: 'k', c, on })} onOuch={() => setSore((n) => n + 1)}
        footer={over ? <EndCard pool={pool} onAgain={() => nav.go(`/pool/new/${size}`, { replace: true })} onBack={() => nav.go('/pools', { replace: true })} />
          : old ? <Button block variant="secondary" onClick={() => void drain(() => undefined)}>Drain this pool</Button> : undefined}
      />
    </Frame>
  );
}

export function SharedPool({ poolId }: { poolId: string }) {
  const nav = useNav();
  const { doc, loading } = useDoc<PoolDoc>(POOLS, poolId);
  const { online, syncing } = useConnection();
  const good = doc && isPoolDoc(doc.data) && doc.data.done?.outcome !== 'drained' ? doc : undefined;
  // A fresh link may be a moment ahead of the sync.
  const [patient, setPatient] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setPatient(false), 4000);
    return () => clearTimeout(timer);
  }, [poolId]);
  const back = (): void => nav.go('/pools', { replace: true });
  return (
    <PartnerGate title="These pools fit two otters">
      {good ? <OpenPool key={poolId} doc={good} /> : (
        <Screen title="Shared pool" back={back} tone="play">
          {!doc && (loading || (patient && (syncing || online))) ? (
            <div aria-busy="true" aria-label="Loading the pool"><Skeleton className="mx-auto aspect-[4/5] w-full max-w-sm rounded-card" /></div>
          ) : (
            <EmptyState icon="🌊" title={TEXT.poolGone} body="The tide takes them all in the end." action={<Button onClick={back}>See the pools</Button>} />
          )}
        </Screen>
      )}
    </PartnerGate>
  );
}
