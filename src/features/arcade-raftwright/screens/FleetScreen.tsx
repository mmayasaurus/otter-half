// Every raft the two of you have launched, newest first, with the one being built in front.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useMembers } from '@/core/sdk';
import { Card, EmptyState, Screen, Skeleton, toast } from '@/core/ui';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { copy } from '../content';
import { checkMilestones, useFleet, useRemembered } from '../data/store';
import { SECTIONS_PER_RAFT, fleetView, raftName } from '../logic/fleet';
import { RaftArt } from '../view/art';
import { useLeave } from '../view/bits';

/** Rafts drawn at first; the rest follow on request, so a big fleet opens as fast as a small one. */
const PAGE = 40;

function Raft({ k, sections, arriving, calm }: { k: number; sections: number; arriving: boolean; calm: boolean }) {
  const done = sections >= SECTIONS_PER_RAFT;
  return (
    <motion.li
      className="min-w-0" initial={arriving && !calm ? { x: '-110%', opacity: 0 } : false} animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.7, ease: 'easeOut' }} data-testid={done ? 'rw-raft' : 'rw-raft-next'}
    >
      <Card padded={false} variant={done ? 'raised' : 'outline'} className="h-full overflow-hidden p-2 text-center">
        <motion.div
          animate={calm || !done ? undefined : { y: [0, -3, 0], rotate: [0, 0.8, 0] }}
          transition={{ duration: 3 + (k % 4) * 0.35, delay: (k % 5) * 0.3, repeat: Infinity, ease: 'easeInOut' }}
        >
          <RaftArt k={k} sections={sections} className="w-full" />
        </motion.div>
        <p className="mt-1 text-balance font-display text-base leading-tight">{done ? raftName(k) : copy.fleet.building}</p>
        <p className="text-xs text-ink-2 nums">{done ? copy.fleet.number(k + 1) : copy.fleet.sections(sections)}</p>
      </Card>
    </motion.li>
  );
}

export function FleetScreen() {
  const back = useLeave();
  const calm = useCalmEffects();
  const members = useMembers();
  const { total, loading } = useFleet();
  const [pages, setPages] = useState(1);
  const { sections, rafts, onNext } = fleetView(total.sections);
  const { value: seen, known: seenKnown, remember } = useRemembered('fleetSeen', 0);
  // Which rafts are new is decided once, so the first picture waits for what I have already seen.
  const known = (!loading || total.sections !== undefined) && (sections === 0 || seenKnown);

  // The newest raft sails in once, the first time the fleet is looked at after it was finished.
  const before = useRef<number | null>(null);
  if (known && before.current === null) before.current = seen;
  const arrived = before.current ?? 0;
  useEffect(() => {
    if (known && rafts > seen) void remember(rafts);
  }, [known, rafts, seen, remember]);
  useEffect(() => checkMilestones((n) => toast(copy.fleet.milestoneToast(n), { icon: '🛶', tone: 'good', key: 'rw-fleet' })), []);

  if (!known) return <Screen title={copy.fleet.title} back={back} tone="play"><div className="grid grid-cols-2 gap-3 pt-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="card" height={150} />)}</div></Screen>;
  if (sections === 0) {
    return (
      <Screen title={copy.fleet.title} back={back} tone="play">
        <EmptyState icon="🛶" title={copy.fleet.emptyTitle} body={copy.fleet.emptyBody} />
      </Screen>
    );
  }
  const shown = Math.min(rafts, pages * PAGE);
  return (
    <Screen title={copy.fleet.title} back={back} tone="play">
      <div className="flex flex-col gap-4 pt-4">
        <ul className="grid grid-cols-2 gap-3">
          <Raft k={rafts} sections={onNext} arriving={false} calm={calm} />
          {Array.from({ length: shown }, (_, i) => rafts - 1 - i).map((k) => <Raft key={k} k={k} sections={SECTIONS_PER_RAFT} arriving={k >= arrived} calm={calm} />)}
        </ul>
        {shown < rafts && <button type="button" className="min-h-11 font-bold text-primary" onClick={() => setPages((n) => n + 1)}>{copy.fleet.more}</button>}
        <p className="text-center text-sm font-bold text-ink-2 nums" data-testid="rw-lashed-by">
          {members.map((m) => copy.fleet.lashed(m.name, Math.max(0, total.by?.[m.id] ?? 0))).join(' · ')}
        </p>
      </div>
    </Screen>
  );
}
