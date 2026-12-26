// The story of one goal, and everything you can do to it.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Archive, MoonStar, Pencil, Undo2, Waves } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { link, useNav } from '@/core/nav';
import { useSession } from '@/core/sdk';
import { Button, Card, EmptyState, IconButton, ListRow, Menu, Row, Screen, Section, Sheet, Skeleton, Stack, Stepper } from '@/core/ui';
import { useCareItems, useLowTide } from '@/kits/pet-cove-kit';
import type { CareItem } from '@/kits/pet-cove-kit';
import { useGoalActions } from '../actions';
import { FinishLineCheer, RibbonGlyph } from '../components/FinishLineCheer';
import { RhythmFrond } from '../components/RhythmFrond';
import { RhythmString } from '../components/RhythmString';
import { areaOf } from '../content/areas';
import { findGoal, useForageDay, useForageUi, useGoalRhythm, useNowUntil, useReady } from '../hooks';
import type { ForageDay } from '../hooks';
import { latelySentence, rhythmBand } from '../logic/beads';
import type { Blades } from '../logic/beads';
import { addDays, formatLong } from '../logic/dates';
import { launchLabel, parseLink, returnPath, withReturn } from '../logic/launch';
import { GOAL_LIMITS, PART_LABELS, anchorSentence, scheduleSummary } from '../logic/schedule';
import { SHARE_LABELS, partnerSeesLine, shareOfItem } from '../logic/share';
import { GROUP_ORDER, UNDO_WINDOW_MS, canSetAside, entriesFor, isResting, isSetAside } from '../logic/today';
import { ribbonFor, useRibbons } from '../ribbons';

const LATELY_DAYS = 30;

export default function GoalDetail({ goalId }: { goalId: string }): ReactNode {
  const nav = useNav();
  const day = useForageDay();
  const ready = useReady();
  const shared = findGoal(useCareItems({ owner: 'raft', includeArchived: true }), goalId);
  const garden = shared && day.installed('pet-holdfasts') ? shared.id : null;
  const item = findGoal(day.all, goalId);

  useEffect(() => {
    if (garden) nav.open('pet-holdfasts', `/?item=${encodeURIComponent(garden)}`, { replace: true });
  }, [garden, nav]);

  if (item) return <Detail item={item} day={day} />;
  return (
    <Screen title="Goal">
      {!ready || garden ? <Skeleton variant="card" lines={3} /> : (
        <EmptyState icon="🌊" title="That goal isn't here." action={<Button onClick={() => nav.go('/', { replace: true })}>See today</Button>} />
      )}
    </Screen>
  );
}

function Detail({ item, day }: { item: CareItem; day: ForageDay }): ReactNode {
  const nav = useNav();
  const { partner } = useSession();
  const { today, view } = day;
  const actions = useGoalActions();
  const [resting, setResting] = useState(false);
  const [days, setDays] = useState(7);
  const lowTide = useLowTide().on;
  const ribbon = ribbonFor(item, day.entriesToday, useRibbons());

  const kind = item.schedule.kind;
  const tide = GROUP_ORDER.flatMap((g) => view.groups[g]).find((r) => r.item.id === item.id);
  const complete = tide?.complete ?? false;
  const last = entriesFor(item, day.entriesToday).at(-1);
  const undoUntil = last && last.at + UNDO_WINDOW_MS;
  const at = useNowUntil([undoUntil]);
  const canUntick = undoUntil !== undefined && undoUntil > at;
  const lately = useMemo(() => entriesFor(item, day.recent).filter((e) => e.day > addDays(today, -LATELY_DAYS)), [item, day.recent, today]);
  const target = parseLink(item.launch);
  const canLaunch = target !== null && day.installed(target.feature);
  const label = launchLabel(item.launch);
  const area = areaOf(item.areaId);
  const share = shareOfItem(item);
  const aside = isSetAside(item, today);
  const paused = aside || isResting(item, today);
  const busy = actions.pending.has(item.id);
  const edit = `/goal/${encodeURIComponent(item.id)}/edit`;

  const primary = (): void => {
    if (canLaunch && target) {
      const go = withReturn(target, item.id, link('pet-goals', returnPath(item.id)));
      nav.open(go.feature, go.path);
    } else void actions.complete(item);
  };

  return (
    <Screen title="Goal"
      actions={!item.archivedAt && <>
        <IconButton label="Edit goal" icon={Pencil} onClick={() => nav.go(edit)} />
        <Menu label="More" items={[
          canUntick && last && { label: 'Untick', icon: Undo2, onSelect: () => void actions.untick(last.id, ribbon !== undefined) },
          !paused && tide !== undefined && canSetAside(tide) && { label: 'Not today', icon: Waves, onSelect: () => void actions.setAside(item) },
          { label: 'Rest this goal…', icon: MoonStar, onSelect: () => setResting(true) },
          { label: 'Tuck away', icon: Archive, onSelect: () => void actions.tuckAway(item).then((done) => { if (done) nav.go('/', { replace: true }); }) },
        ]} />
      </>}
      footer={item.archivedAt ? undefined : (
        <Row gap={2}>
          {!complete && <Button variant="secondary" disabled={busy} onClick={() => void actions.completeTiny(item)}>Tiny version</Button>}
          <Button className="flex-1" loading={busy} disabled={complete} onClick={primary}>{complete ? 'Done for today' : canLaunch ? `Open ${label}` : 'Done today'}</Button>
        </Row>
      )}>
      <div className="flex items-start gap-4">
        <span aria-hidden="true" className="grid size-18 shrink-0 place-items-center rounded-full bg-tone-soft text-4xl">{item.icon}</span>
        <div className="min-w-0 flex-1 pt-1">
          <h2 className="text-2xl leading-tight wrap-anywhere text-ink">{item.title}</h2>
          {item.anchor && <p className="mt-1 wrap-anywhere text-ink-2">{anchorSentence(item.anchor, item.title)}</p>}
          {item.tiny && <p className="mt-2 w-fit max-w-full rounded-control bg-shell-soft px-3 py-1.5 text-sm font-bold wrap-anywhere text-ink">Tiny: {item.tiny}</p>}
        </div>
        {ribbon?.folded && <RibbonGlyph entryId={ribbon.entryId} />}
      </div>
      {ribbon && !ribbon.folded && <div className="-mx-3 mt-4"><FinishLineCheer ribbon={ribbon} /></div>}
      {paused && !item.archivedAt && item.pausedUntil && (
        <Card variant="inset" padded="sm" className="mt-4">
          <Row justify="between" gap={3}>
            <p className="min-w-0 text-ink">{aside ? 'Set aside for today.' : `Resting. Back on ${formatLong(item.pausedUntil)}.`}</p>
            <Button size="sm" variant="secondary" onClick={() => void actions.wake(item)}>{aside ? 'Bring back' : 'Wake now'}</Button>
          </Row>
        </Card>
      )}
      {item.archivedAt && <p className="mt-4 text-ink-2">Tucked away. Bring it back from the Tucked away list.</p>}
      {kind !== 'once' && <RhythmBlock item={item} holding={lowTide} showFrond={kind !== 'anytime'} active={day.active} />}
      <Section title="Lately"><p className="text-ink">{latelySentence(lately, LATELY_DAYS)}</p></Section>
      <Section>
        <Card padded={false}>
          <ListRow title="How often" subtitle={scheduleSummary({ ...item.schedule, part: 'any' }, today)} clamp={false} />
          {kind !== 'anytime' && <ListRow title="Part of day" subtitle={PART_LABELS[item.schedule.part ?? 'any']} />}
          <ListRow title="Area" subtitle={area ? `${area.emoji} ${area.name}` : 'None'} />
          {canLaunch && <ListRow title="Opens" subtitle={label} />}
          <ListRow title="Who sees it" subtitle={<>{SHARE_LABELS[share]}<span className="mt-0.5 block text-sm">{partnerSeesLine(share, partner?.name)}</span></>} clamp={false} />
        </Card>
      </Section>
      <Sheet open={resting} onClose={() => setResting(false)} title="Rest this goal" description="It leaves the tide and floats back by itself. Nothing is lost."
        footer={<Button block onClick={() => { setResting(false); void actions.rest(item, days); }}>Let it rest</Button>}>
        <Stack gap={3}>
          <Stepper label="Days" {...GOAL_LIMITS.rest} value={days} onChange={setDays} />
          <p className="font-bold text-ink" aria-live="polite">Back on {formatLong(addDays(today, days))}.</p>
        </Stack>
      </Sheet>
      {actions.toastNode}
    </Screen>
  );
}

function RhythmBlock({ item, holding, showFrond, active }: { item: CareItem; holding: boolean; showFrond: boolean; active: readonly CareItem[] }): ReactNode {
  const { score, beads, createdDay } = useGoalRhythm(item);
  const ready = useReady();
  const band = rhythmBand(score);
  const [about, setAbout] = useState(false);
  const [ui, patchUi] = useForageUi();
  const [grow, setGrow] = useState(false);
  const seen = useRef<Blades | null>(null);

  // A blade that is new since the last visit grows in, once. A thinner frond is simply drawn, without comment.
  const before = ui.lastBand?.[item.id];
  useEffect(() => {
    if (!ready || !showFrond || seen.current === band.blades) return;
    const was = seen.current ?? before ?? 1;
    seen.current = band.blades;
    if (band.blades > was) {
      setGrow(true);
      sfx.play('levelup', { volume: 0.35 });
      haptics.light();
    }
    if (band.blades !== (before ?? 1)) {
      const kept = Object.fromEntries(Object.entries(ui.lastBand ?? {}).filter(([id]) => active.some((i) => i.id === id)));
      patchUi({ lastBand: { ...kept, [item.id]: band.blades } });
    }
  }, [ready, showFrond, band.blades, before, ui.lastBand, active, item.id, patchUi]);

  return (
    <Section title="Rhythm">
      <button type="button" onClick={() => setAbout(true)} className="block w-full rounded-card text-left" aria-describedby="pg-band">
        <RhythmString beads={beads} item={item} createdDay={createdDay} />
        {showFrond && (
          <span className="mt-1 flex items-center gap-3">
            <RhythmFrond key={`${band.blades}`} blades={band.blades} grow={grow} />
            <span id="pg-band" className="min-w-0">
              <span className="block font-display text-lg text-ink">{band.name}{holding && ' · holding'}</span>
              <span className="block text-sm text-ink-2">{holding ? 'Rhythm holds steady during Low Tide.' : 'What is this?'}</span>
            </span>
          </span>
        )}
      </button>
      <Sheet open={about} onClose={() => setAbout(false)} title="About rhythm">
        <p className="text-ink">Rhythm rises each time you do this and settles slowly when life gets busy. One quiet day barely moves it. It never resets.</p>
      </Sheet>
    </Section>
  );
}
