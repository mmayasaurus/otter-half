// The Tide Run as the list and the home screen show it: the shopper's otter paddling a wave as the basket fills,
// and the Landed card afterwards.
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { haptics, useReducedMotion } from '@/core/fx';
import { now, useChannel, usePresence } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Card, Countdown, IconButton, OtterAvatar } from '@/core/ui';
import { ThanksStamp, useThanks } from '@/kits/us-common-kit';
import { CHEER_GAP_MS, RUN_CHANNEL, SETTING } from '../constants';
import { COPY, nice, paddlingLines, pick } from '../content/copy';
import { useListsApp, useNowAt } from '../hooks';
import type { ListRowData, LiveRun } from '../hooks';
import { isOpen } from '../logic/itemState';
import type { ItemRow } from '../logic/itemState';
import { lastCallOpen, progressCaption, runProgress } from '../logic/run';
import type { RunProgress } from '../logic/run';
import { runRef } from '../refs';
import type { RunMsg } from '../types';

const WAVE = 'M0 14 Q10 6 20 14 T40 14 T60 14 T80 14 T100 14 T120 14 T140 14 T160 14 T180 14 T200 14';

function Wave({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-5 w-full overflow-visible" fill="none" strokeWidth="3" strokeLinecap="round">
      <path d={WAVE} className={className} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** The otter's place along the wave is the share of the basket. A static bar under reduced motion. */
export function WaveTrack({ progress, shopper, size = 44 }: { progress: RunProgress; shopper: Member; size?: number }) {
  const reduced = useReducedMotion();
  const part = Math.round(progress.fraction * 100);
  if (reduced) {
    return (
      <div role="progressbar" aria-label="In the basket" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.got} className="h-2.5 overflow-hidden rounded-pill bg-surface-2">
        <div className="h-full rounded-pill bg-cove" style={{ width: `${part}%` }} />
      </div>
    );
  }
  return (
    <div role="progressbar" aria-label="In the basket" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.got} className="relative" style={{ height: size + 6 }}>
      <Wave className="stroke-line-strong" />
      {/* Uncovered up to the otter. Dashes would not do: with a non-scaling stroke they ignore the stretched width. */}
      <motion.div className="absolute inset-0" initial={false} animate={{ clipPath: `inset(-6px calc((100% - ${size}px) * ${1 - progress.fraction} + ${progress.fraction < 1 ? size / 2 : 0}px) -6px 0px)` }} transition={{ duration: 0.5 }}>
        <Wave className="stroke-cove" />
      </motion.div>
      <motion.div
        className="absolute bottom-1.5"
        style={{ width: size, marginLeft: -size / 2 }}
        initial={false}
        animate={{ left: `calc(${size / 2}px + (100% - ${size}px) * ${progress.fraction})` }}
        transition={{ type: 'spring', stiffness: 90, damping: 14 }}
      >
        <motion.div
          key={progress.got}
          initial={{ y: 0, rotate: 0 }}
          animate={progress.total > 0 && progress.got >= progress.total ? { y: [0, -16, 0], rotate: [0, 360] } : { y: [0, -7, 0], rotate: [0, 6, 0] }}
          transition={{ duration: 0.55 }}
        >
          <OtterAvatar look={shopper.otter} size={size} mood={progress.got > 0 ? 'excited' : 'happy'} animated={false} />
        </motion.div>
      </motion.div>
    </div>
  );
}

export function shopperOf(run: LiveRun, me: Member, partner: Member | null): Member {
  return run.data.by === me.id || !partner ? me : partner;
}

/** On the list, while a run is on and I am not in shop mode. */
export function RunCard({ run, rows, shared, quiet, onJoin }: { run: LiveRun; rows: readonly ItemRow[]; shared: boolean; quiet: boolean; onJoin(): void }) {
  const { me, partner } = useListsApp();
  const presence = usePresence();
  const shopper = shopperOf(run, me, partner);
  const theirs = shopper.id !== me.id;
  // The shopper's taps arrive on the channel a moment before the documents; trust them for a few seconds.
  const [ahead, setAhead] = useState<Readonly<Record<string, boolean>>>({});
  const send = useChannel<RunMsg>(RUN_CHANNEL, (msg) => {
    if (msg.t === 'tick' && msg.listId === run.data.listId) setAhead((a) => ({ ...a, [msg.itemId]: msg.done }));
  });
  useEffect(() => {
    if (Object.keys(ahead).length === 0) return;
    const timer = setTimeout(() => setAhead({}), 3000);
    return () => clearTimeout(timer);
  }, [ahead]);
  const early = rows.map((r) => (r.id in ahead && r.data.done !== ahead[r.id] ? { ...r, data: { ...r.data, done: ahead[r.id], doneAt: run.data.lastCallUntil } } : r));
  const progress = runProgress(early, run.data);
  const t = useNowAt(run.data.lastCallUntil);
  const calling = shared && lastCallOpen(run.data, t);
  const [cheeredAt, setCheeredAt] = useState(0);
  const canCheer = useNowAt(cheeredAt ? cheeredAt + CHEER_GAP_MS : undefined) - cheeredAt >= CHEER_GAP_MS;
  return (
    <Card tone="cove" className="mb-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 font-display text-lg font-semibold text-ink">{theirs ? pick(paddlingLines(shopper.name), run.id) : 'Your run is on'}</p>
        <p className="nums shrink-0 text-sm font-extrabold text-ink-2">{progress.got} of {progress.total}</p>
      </div>
      <WaveTrack progress={progress} shopper={shopper} />
      <p className="mt-1 text-sm font-bold text-ink-2">
        {theirs && !presence.online ? `${shopper.name} is ${COPY.lapsedSignal}` : progressCaption(progress)}
      </p>
      {calling && (
        <p className="mt-3 rounded-control bg-surface px-3 py-2 text-sm font-bold text-ink">
          {quiet ? COPY.lastCallQuiet : <>{theirs ? `${shopper.name}’s heading out. Last call!` : 'Last call is out'} · <Countdown to={run.data.lastCallUntil} /></>}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={onJoin}>{theirs ? 'Join the run' : 'Back to the run'}</Button>
        {theirs && presence.online && (
          <Button
            size="sm" variant="secondary" disabled={!canCheer}
            onClick={() => {
              haptics.light();
              send({ t: 'cheer', listId: run.data.listId });
              setCheeredAt(now());
            }}
          >
            {canCheer ? 'Cheer 👏' : 'Cheered!'}
          </Button>
        )}
      </div>
    </Card>
  );
}

/** After a run: what came back and what is still open, until it is dismissed. */
export function LandedCard({ list, run, rows }: { list: ListRowData; run: LiveRun; rows: readonly ItemRow[] }) {
  const { me, partner } = useListsApp();
  const [seen, setSeen] = useMySetting(SETTING.runSeen, '');
  const by = run.data.endedBy ?? run.data.by;
  const mine = by === me.id;
  const ref = runRef(run.id, list.data.title, list.data.emoji);
  const thanked = useThanks({ about: ref, kind: 'stamp', to: me.id }).length > 0;
  // The shopper has had their own landing; they see this again only when it was noticed.
  if (seen === run.id || !partner || list.isPrivate || (mine && !thanked)) return null;
  // What the run left behind, not what has been thought of since.
  const open = rows.filter((r) => isOpen(r) && r.view.lastAdd <= (run.data.endedAt ?? Infinity)).slice(0, 5).map((r) => nice(r.data.title));
  return (
    <Card tone="shell" className="mb-4">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="relative shrink-0 text-4xl">🏝️<span className="absolute -top-3 left-1"><OtterAvatar look={(mine ? me : partner).otter} size={30} mood="happy" animated={false} /></span></span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold text-ink">{mine ? 'You' : partner.name} landed · <span className="nums">{run.data.got ?? 0} of {run.data.total ?? 0}</span></p>
          {open.length > 0 && <p className="text-sm font-semibold break-words text-ink-2">Still open: {open.join(', ')}</p>}
        </div>
        <IconButton label="Put this card away" icon={<X />} onClick={() => void setSeen(run.id)} />
      </div>
      <div className="mt-1"><ThanksStamp about={ref} to={by} /></div>
    </Card>
  );
}

/** The otter that pops up on the shopper's phone when a cheer arrives. */
export function CheerPop({ line, from }: { line: string; from: Member }) {
  const reduced = useReducedMotion();
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGone(true), 2600);
    return () => clearTimeout(t);
  }, []);
  if (gone) return null;
  return (
    <motion.div
      role="status"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 60 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 18 }}
      className="pointer-events-none absolute right-4 bottom-full z-10 mb-2 flex items-center gap-2 rounded-pill bg-together-soft py-1 pr-4 pl-1 text-sm font-extrabold text-ink shadow-pop"
    >
      <OtterAvatar look={from.otter} size={40} mood="excited" />
      {line}
    </motion.div>
  );
}
