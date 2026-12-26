// The Cove at a glance: a card for the home screen, and the scene at the top of the Float (spec 4.17).
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { now, useSession } from '@/core/sdk';
import { useToday as useDayKey } from '@/core/services';
import { Button, Card, toast } from '@/core/ui';
import { FloatBackdrop, OtterPair } from '@/kits/pet-otter-kit';
import { SQUEEZE_REF, useCareToday } from '../care';
import { COVE } from '../constants';
import { PEARL, PEEK, RAFT, fill } from '../content/copy';
import { useMinute } from '../hooks';
import { completeCareItem, useToday } from '../items';
import { timeOfDayAt, wallClock } from '../logic/dates';
import { peekAction, sceneFor } from '../logic/peek';
import { launchWith } from '../logic/today';
import { whereaboutsLine } from '../logic/whereLogic';
import { usePearlHalf } from '../pearl';
import { useMorningLine, useRaftUp } from '../raft';
import { useLowTide, useSky } from '../rest';
import { useTides } from '../tides';
import type { CovePeekProps, TodayRow, Whereabouts } from '../types';
import { useWhereabouts } from '../whereabouts';
import { useCareToast } from './CareToast';
import { SqueezeButton } from './LowTideSheet';
import { PawHold } from './PawHold';
import { TidePoolMeter } from './TidePoolMeter';
import { TodayList } from './TodayList';
import { WarmthMeter } from './WarmthMeter';
import { HalfPearl, explain, useNames, useNotices } from './parts';

/** Everything the scene shows, in the drawing order both phones share. */
function useScene() {
  const { space, me, partner } = useSession();
  const names = useNames();
  const day = useDayKey();
  const minute = useMinute();
  const mine = useWhereabouts(me?.id ?? '');
  const theirs = useWhereabouts(partner?.id ?? '');
  const mySky = useSky(me?.id ?? '');
  const theirSky = useSky(partner?.id ?? '');
  const raft = useRaftUp();
  const { together } = useTides();
  const pearl = usePearlHalf();
  const lines = useMemo(() => {
    const say = (id: string, name: string, w: Whereabouts): { id: string; line: string; w: Whereabouts } => ({ id, w, line: whereaboutsLine(w, name, `${day}|${id}`) });
    return [...(partner ? [say(partner.id, names.partnerOtter, theirs)] : []), ...(me ? [say(me.id, names.myOtter, mine)] : [])];
  }, [day, me, partner, names.myOtter, names.partnerOtter, mine, theirs]);
  const scene = useMemo(() => {
    const ids = space?.members.map((m) => m.id) ?? [];
    const otters = ids.map((id) => (id === me?.id ? { id, name: names.myOtter, where: mine } : { id, name: names.partnerOtter, where: theirs }));
    return sceneFor(otters, raft.state === 'rafted' && otters.some((o) => o.where.state === 'asleep'));
  }, [space, me?.id, names.myOtter, names.partnerOtter, mine, theirs, raft.state]);
  const sky = { ...(me && mySky ? { [me.id]: mySky } : {}), ...(partner && theirSky ? { [partner.id]: theirSky } : {}) };
  return { lines, scene, sky, raft, pearl, kelp: Math.min(1, together / COVE.kelpFullAtTides), timeOfDay: timeOfDayAt(wallClock(minute || now()).hour) };
}

/** Said once, the morning after. It stays while this screen is open and never returns. */
function useMorning(): boolean {
  const morning = useMorningLine();
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!morning) return;
    setSeen(true);
    const timer = setTimeout(morning.dismiss, 4000);
    return () => clearTimeout(timer);
  }, [morning]);
  return seen;
}

function PeekCard({ onOpen }: { onOpen(): void }): ReactNode {
  const nav = useNav();
  const s = useScene();
  const morning = useMorning();
  const rows = useToday();
  const care = useCareToday();
  const low = useLowTide();
  const { toastNode, show } = useCareToast();
  const [busy, setBusy] = useState(false);
  const act = peekAction({ inWindow: s.raft.inWindow, held: s.raft.mine, rows, resting: low.on, squeezed: care.some((e) => e.refId === SQUEEZE_REF) });
  const complete = async (row: TodayRow): Promise<void> => {
    if (row.item.launch && act.kind === 'tick') { nav.go(launchWith(row.item.launch, row.item.id, nav.full)); return; }
    setBusy(true);
    try { show(await completeCareItem(row.item.id)); } catch (error) { toast(explain(error)); } finally { setBusy(false); }
  };
  const status = morning ? RAFT.morning : (s.lines.find((l) => l.w.state !== 'home') ?? s.lines.at(-1))?.line;
  const text = act.kind === 'raft-up' ? PEEK.raftUp : act.kind === 'paw' ? PEEK.addPaw : act.kind === 'tick' ? fill(PEEK.tick, { title: act.row.item.title }) : PEEK.open;
  return (
    <Card padded={false} tone="cove" className="relative overflow-hidden">
      <button type="button" onClick={onOpen} aria-label={`${PEEK.cardLabel}. ${s.scene.label}${s.pearl.waiting ? ` ${PEARL.glint}.` : ''}`} className="absolute inset-0 z-10 rounded-card" />
      <div className="relative overflow-hidden rounded-t-card" aria-hidden="true">
        {/* The backdrop melts into the page at its rim. Inside a card that rim is cropped away. */}
        <div style={{ margin: '-3% -5% -5%' }}>
          <FloatBackdrop timeOfDay={s.timeOfDay} kelp={s.kelp} aspect={3}>
            <OtterPair scene={s.scene.scene} poses={s.scene.poses} faces={s.scene.faces} away={s.scene.away} sky={s.sky} size={184} label="" />
          </FloatBackdrop>
        </div>
        {s.pearl.waiting && <span className="absolute right-3 bottom-2"><HalfPearl size={30} className="ck-rock" /></span>}
      </div>
      <p className="px-3.5 pt-1.5 text-sm leading-snug text-ink-2">{status}</p>
      <div className="flex items-center justify-between gap-3 px-3 pt-1 pb-2.5">
        <WarmthMeter compact />
        <div className="relative z-20 min-w-0">
          {act.kind === 'squeeze'
            ? <SqueezeButton onResult={show} />
            : (
              <Button size="sm" loading={busy} className="max-w-full" onClick={() => { if (act.kind === 'paw' || act.kind === 'tick') void complete(act.row); else onOpen(); }}>
                <span className="block truncate">{text}</span>
              </Button>
            )}
        </div>
      </div>
      {toastNode}
    </Card>
  );
}

function PeekHero({ onOpen }: { onOpen?(): void }): ReactNode {
  const s = useScene();
  const morning = useMorning();
  const { toastNode, show } = useCareToast();
  const pad = s.raft.inWindow || s.raft.mine;
  const scene = (
    <FloatBackdrop timeOfDay={s.timeOfDay} kelp={s.kelp} aspect={1.35}>
      <OtterPair scene={s.scene.scene} poses={s.scene.poses} faces={s.scene.faces} away={s.scene.away} sky={s.sky} size={350} label={s.scene.label} />
    </FloatBackdrop>
  );
  return (
    <div className="space-y-4">
      <div className="relative">
        {scene}
        {onOpen && <button type="button" aria-label={PEEK.open} onClick={onOpen} className="absolute inset-0 rounded-card" />}
        {s.pearl.waiting && <span className="absolute right-4 bottom-3"><HalfPearl size={40} className="ck-rock" /></span>}
      </div>
      <div className="space-y-0.5 text-center text-ink-2">
        {morning && <p className="font-bold text-pearl">{RAFT.morning}</p>}
        {s.lines.map((l) => <p key={l.id}>{l.line}</p>)}
        {s.pearl.waiting && s.pearl.fresh && <p className="font-bold text-pearl">{PEARL.fresh}</p>}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
        <WarmthMeter compact />
        <div className="min-w-52 max-w-72 flex-1"><TidePoolMeter compact /></div>
      </div>
      {pad && <PawHold onComplete={() => undefined} />}
      <TodayList compact max={3} onResult={show} />
      {toastNode}
    </div>
  );
}

export function CovePeek({ variant, onOpen }: CovePeekProps): ReactNode {
  const nav = useNav();
  useNotices();
  return variant === 'hero' ? <PeekHero onOpen={onOpen} /> : <PeekCard onOpen={onOpen ?? (() => nav.open('pet-cove'))} />;
}
