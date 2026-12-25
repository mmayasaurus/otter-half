// /pools — the shared pools: what is open, what we finished, and a way to fill a new one.
import { useMemo } from 'react';
import { useDoc, useMe, usePartner } from '@/core/sdk';
import type { Doc, Member } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Badge, Button, Card, EmptyState, ListRow, PartnerGate, Screen, Section, Skeleton, Stack, TimeAgo, formatDuration } from '@/core/ui';
import { useCoopRecord } from '@/kits/arcade-kit';
import { PackedBoardPreview } from '@/kits/arcade-board-kit';
import { useThemeColors } from '@/core/gamekit';
import { TEXT } from '../content/copy';
import { GAME, SEEN, type PoolDoc, type SeenDoc } from '../data/docs';
import { usePoolBoard, usePoolPresence, usePools } from '../data/usePool';
import { sinceSeen } from '../logic/log';
import { packBits } from '../logic/grid';
import { poolName } from '../logic/names';
import { ouchCount, percentOpen } from '../logic/pool';
import { OUCH_LIMIT, POOL_SIZES, SIZE_NAMES, SPECS, type PoolSize } from '../logic/spec';
import { PawPads, PawsBar } from '../ui/Bits';
import { SizeArt } from '../ui/SizeArt';

const PREVIEW = ['primary'] as const;

function OpenPool({ doc, partner }: { doc: Doc<PoolDoc>; partner: Member }) {
  const nav = useNav();
  const me = useMe();
  const { state, board, moves } = usePoolBoard(doc.id, doc.data);
  const { data: seen } = useDoc<SeenDoc>(SEEN, `${me.id}.${doc.id}`);
  const here = usePoolPresence().inPool === doc.id;
  const { primary } = useThemeColors(PREVIEW);
  const packed = useMemo(() => packBits(state.open), [state.open]);
  const news = useMemo(() => (board ? sinceSeen(board, moves, seen?.last ?? '', 2).cells.length : 0), [board, moves, seen?.last]);
  const name = poolName(doc.data.seed);
  const percent = percentOpen(state);
  return (
    <Card data-testid="uh-open-pool" data-pool={doc.id}>
      <div className="flex items-center gap-4">
        <PackedBoardPreview packed={packed} bits={1} size={SPECS[doc.data.size]} palette={[null, primary]} width={72} label={`${name}, ${percent} percent open`} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-xl">{name}</p>
          <p className="text-sm text-ink-2">{SIZE_NAMES[doc.data.size]} · {percent}% open</p>
          <div className="my-1"><PawPads ouches={ouchCount(state)} limit={OUCH_LIMIT} /></div>
          {here ? <Badge tone="good">{partner.name} is here</Badge> : news > 0 && (
            <p className="text-sm font-semibold">{partner.name} opened {news} since your last visit</p>
          )}
        </div>
      </div>
      <Button block className="mt-3" onClick={() => nav.go(`/pool/${doc.id}`)}>Hop in</Button>
    </Card>
  );
}

function NewPool({ size }: { size: PoolSize }) {
  const nav = useNav();
  const spec = SPECS[size];
  return (
    <Card data-testid={`uh-new-${size}`}>
      <div className="flex items-center gap-4">
        <SizeArt size={size} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl">{SIZE_NAMES[size]}</p>
          <p className="text-sm text-ink-2">{spec.cols} × {spec.rows} · {spec.urchins} urchins</p>
        </div>
      </div>
      <Button block variant="secondary" className="mt-3" onClick={() => nav.go(`/pool/new/${size}`)} aria-label={`Fill a new ${SIZE_NAMES[size]}`}>Fill a new pool</Button>
    </Card>
  );
}

function Best({ size }: { size: PoolSize }) {
  const ms = useCoopRecord(GAME, `pool-${size}`);
  return (
    <div className="flex-1 text-center">
      <p className="text-xs font-bold text-ink-2">{SIZE_NAMES[size]}</p>
      <p className="font-display text-xl nums">{ms === undefined ? '—' : formatDuration(ms, 'clock', 'floor')}</p>
    </div>
  );
}

export function JointBests() {
  return <div className="flex gap-2" data-testid="uh-joint">{POOL_SIZES.map((s) => <Best key={s} size={s} />)}</div>;
}

function PoolLists({ partner }: { partner: Member }) {
  const nav = useNav();
  const me = useMe();
  const { open, finished, loading } = usePools();
  if (loading) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading pools">
        {POOL_SIZES.map((s) => <Skeleton key={s} className="h-32 w-full rounded-card" />)}
      </div>
    );
  }
  return (
    <>
      {open.length + finished.length === 0 && <EmptyState compact icon="🌊" title={TEXT.noPools} />}
      <Stack gap={3}>
        {POOL_SIZES.flatMap((size) => {
          const mine = open.filter((d) => d.data.size === size);
          return mine.length > 0 ? mine.map((d) => <OpenPool key={d.id} doc={d} partner={partner} />) : [<NewPool key={size} size={size} />];
        })}
      </Stack>
      <Section title="Joint bests"><Card><JointBests /></Card></Section>
      {finished.length > 0 && (
        <Section title="Finished lately">
          <Card padded={false}>
            <ul className="divide-y divide-line">
              {finished.map((d) => {
                const done = d.data.done!;
                const mine = done.opened[me.id] ?? 0;
                const theirs = done.opened[partner.id] ?? 0;
                return (
                  <li key={d.id}>
                    <ListRow
                      leading={done.outcome === 'cleared' ? '🐚' : '🌊'} clamp={false} title={poolName(d.data.seed)} onClick={() => nav.go(`/pool/${d.id}`)}
                      subtitle={(
                        <span className="flex flex-col gap-1.5">
                          <span>{SIZE_NAMES[d.data.size]} · {done.outcome === 'cleared' ? `clear in ${formatDuration(done.tideMs, 'clock', 'floor')}` : 'the tide came in'} · <TimeAgo ts={done.at} /></span>
                          <PawsBar mine={mine} theirs={theirs} colors={[me.color, partner.color]} label="Opened together" />
                        </span>
                      )}
                    />
                  </li>
                );
              })}
            </ul>
          </Card>
        </Section>
      )}
    </>
  );
}

export function Pools() {
  const nav = useNav();
  return (
    <Screen title="Shared pools" subtitle="Open them together, now or later" back={() => nav.go('/', { replace: true })} tone="play">
      <PartnerGate title="These pools fit two otters" body="Invite your partner and fill one together. Solo pools and Quick Dip are ready right now.">
        {(partner) => <PoolLists partner={partner} />}
      </PartnerGate>
    </Screen>
  );
}
