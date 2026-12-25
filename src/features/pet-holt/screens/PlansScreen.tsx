// Whole arrangements, saved and put up again (spec 3.6).
import { useMemo, useState } from 'react';
import { Clock3, Plus } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Card, EmptyState, ListRow, Menu, Screen, SegmentedControl, Sheet, Skeleton, Stack, confirmDialog, formatRelative, promptDialog, toast } from '@/core/ui';
import { getItem } from '@/kits/pet-goods-kit';
import { PLAN_NAMES } from '../content/lines';
import { S, planSummary } from '../content/strings';
import { MAX_PLANS, NAME_MAX, cleanPlanName } from '../logic/plans';
import { cleanSpot, pieceDef, piecesIn } from '../logic/pieces';
import { ROOMS } from '../logic/rooms';
import { useDen } from '../store/den';
import { usePlans, type PlanRow, type PutUp } from '../store/plans';
import type { PlanPiece, RoomKey } from '../types';
import { ROOM_HEIGHT, boxOf } from '../ui/geometry';
import { Banner } from '../ui/Banner';

const says = (error: unknown) => { console.warn('[pet-holt] a plan did not save', error); toast(S.slow, { key: 'pet-holt', tone: 'warn' }); };

export function PlansScreen({ which }: { which: 'mine' | 'commons' }) {
  const den = useDen();
  const nav = useNav();
  const room = which === 'commons' ? 'commons' : 'nook';
  const key: RoomKey = room === 'commons' ? 'commons' : den.myNook;
  const plans = usePlans(room);
  const [replacing, setReplacing] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const bare = piecesIn(den.state, key).length === 0;

  const askName = (initial: string) => promptDialog({
    title: S.plans.nameTitle, label: S.plans.nameLabel, initialValue: initial, maxLength: NAME_MAX,
    validate: (value) => (cleanPlanName(value) ? null : S.plans.needName),
  });
  const suggestion = () => PLAN_NAMES.filter((n) => !plans.named.some((p) => p.name === n))[plans.named.length % PLAN_NAMES.length] ?? PLAN_NAMES[0]!;

  const save = async () => {
    const name = await askName(suggestion());
    if (name === null) return;
    if (plans.named.length >= MAX_PLANS) { setReplacing(name); return; }
    await plans.save(name).then(() => { sfx.play('place'); toast(S.plans.saved(cleanPlanName(name)), { tone: 'good', key: 'pet-holt' }); }, says);
  };

  const tell = (result: PutUp) => {
    if (result === 'same') toast(S.plans.same, { key: 'pet-holt' });
    if (result === 'shifted') toast(S.plans.shifted, { key: 'pet-holt', tone: 'warn' });
    if (result === 'offline') toast(S.plans.offline, { key: 'pet-holt', tone: 'warn' });
  };
  const titleOf = (plan: PlanRow) => (plan.auto ? S.plans.before(plan.name) : plan.name);

  const putUp = async (plan: PlanRow) => {
    const result = plans.preview(plan);
    if (!result.auto) {
      toast([S.plans.same, result.busy || result.gone ? planSummary(result) : ''].filter(Boolean).join(' '), { key: 'pet-holt' });
      return;
    }
    if (!await confirmDialog({ title: S.plans.confirmTitle(titleOf(plan)), body: planSummary(result), confirmLabel: S.plans.putUp })) return;
    setBusy(plan.id);
    try {
      const outcome = await plans.putUp(plan);
      if (outcome !== 'up') { tell(outcome); return; }
      sfx.play('whoosh');
      nav.go(`/room/${which}`);
      // the way back is the room as it was a moment ago, held here so a second plan cannot overwrite it first
      const before: PlanRow = { ...result.auto, id: 'before' };
      toast(S.plans.up(titleOf(plan)), {
        key: 'pet-holt', duration: 8000, action: { label: S.plans.revert, onClick: () => void plans.putUp(before).then(tell, says) },
      });
    } catch (error) {
      says(error);
    } finally {
      setBusy(null);
    }
  };

  const card = (plan: PlanRow) => {
    const mine = plan.savedBy === den.me.id;
    const title = titleOf(plan);
    return (
      <Card key={plan.id} padded="sm" data-plan={plan.id}>
        <div className="flex items-start gap-3">
          <Chalk pieces={plan.pieces} room={key} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-1">
              <h2 className="min-w-0 flex-1 pt-1 font-display text-lg leading-tight text-ink">{plan.auto && <Clock3 aria-hidden="true" className="mr-1 inline size-4 text-ink-3" />}{title}</h2>
              {!plan.auto && (
                <Menu
                  label={S.plans.more(plan.name)}
                  items={[
                    mine && { label: S.plans.rename, onSelect: () => { void askName(plan.name).then((name) => (name === null ? undefined : plans.rename(plan.id, name))).catch(says); } },
                    { label: S.plans.copy, disabled: plans.named.length >= MAX_PLANS, onSelect: () => { void plans.copy(plan).then(() => toast(S.plans.saved(plan.name), { key: 'pet-holt', tone: 'good' }), says); } },
                    mine && {
                      label: S.plans.remove, danger: true,
                      onSelect: () => { void confirmDialog({ title: S.plans.removeTitle(plan.name), body: S.plans.removeBody, confirmLabel: S.plans.remove, danger: true }).then((yes) => (yes ? plans.remove(plan.id) : undefined)).catch(says); },
                    },
                  ]}
                />
              )}
            </div>
            <p className="pb-2 text-sm text-ink-2">{[S.plans.pieces(plan.pieces.length), room === 'commons' && !plan.auto ? S.plans.savedBy(den.personName(plan.savedBy)) : '', formatRelative(plan.savedAt)].filter(Boolean).join(' · ')}</p>
            <Button size="sm" variant="secondary" disabled={!den.online} loading={busy === plan.id} aria-label={`${S.plans.putUp}: ${title}`} onClick={() => void putUp(plan)}>{S.plans.putUp}</Button>
          </div>
        </div>
      </Card>
    );
  };

  return (
    <Screen
      title={S.plans.title}
      headerExtra={<SegmentedControl label={S.plans.switch} value={which} options={[{ value: 'mine', label: S.plans.nook }, { value: 'commons', label: S.plans.commons }]} onChange={(v) => nav.go(`/plans/${v}`, { replace: true })} />}
    >
      <Stack gap={4} className="pb-6">
        {!den.online && <Banner>{S.plans.offline}</Banner>}
        <Card tone="cove" variant="flat">
          <p className="pb-3 text-ink-2">{bare ? S.plans.bareRoom : S.plans.saveBody}</p>
          <Button block icon={Plus} disabled={bare || !den.ready} onClick={() => void save()}>{S.plans.save}</Button>
        </Card>
        {plans.loading && <Skeleton className="h-28 w-full rounded-card" />}
        {plans.auto && card(plans.auto)}
        {plans.named.map(card)}
        {!plans.loading && plans.named.length === 0 && !plans.auto && <EmptyState icon="📐" title={S.plans.empty} body={S.plans.emptyBody} />}
      </Stack>
      <Sheet open={replacing !== null} onClose={() => setReplacing(null)} title={S.plans.full}>
        <div className="flex flex-col gap-1 pb-4">
          {plans.named.filter((p) => room === 'nook' || p.savedBy === den.me.id).map((plan) => (
            <ListRow key={plan.id} title={plan.name} subtitle={S.plans.pieces(plan.pieces.length)} onClick={() => {
              const name = replacing;
              setReplacing(null);
              if (name) void plans.save(name, plan.id).then(() => toast(S.plans.saved(cleanPlanName(name)), { key: 'pet-holt', tone: 'good' }), says);
            }} />
          ))}
          {room === 'commons' && !plans.named.some((p) => p.savedBy === den.me.id) && den.partner && <p className="py-3 text-ink-2">{S.plans.allTheirs(den.partner.name)}</p>}
        </div>
      </Sheet>
    </Screen>
  );
}

const UNIT = 10;
const DASH: Record<string, string> = { rug: '3 2', hang: '1 2.5', water: '5 2', wall: 'none', floor: 'none', shelf: 'none', rack: '2 1.5' };

/** The room as a chalk drawing: outlines only, so a drawer full of plans costs next to nothing. */
function Chalk({ pieces, room }: { pieces: readonly PlanPiece[]; room: RoomKey }) {
  const spec = ROOMS[room];
  const boxes = useMemo(() => pieces.flatMap((p) => {
    const def = pieceDef(getItem(p.itemId));
    const spot = def && cleanSpot(room, def, p);
    return def && spot ? [{ id: p.ownedId, zone: def.zone, ...boxOf(room, def, spot) }] : [];
  }), [pieces, room]);
  return (
    <svg viewBox={`-2 -2 ${spec.cols * UNIT + 4} ${ROOM_HEIGHT * UNIT + 4}`} width={room === 'commons' ? 116 : 84} className="shrink-0 rounded-control bg-surface-2 text-ink-2" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <rect x={0} y={0} width={spec.cols * UNIT} height={ROOM_HEIGHT * UNIT} rx={5} strokeWidth={1.4} opacity={0.6} />
      <path d={`M${spec.lane[0] * UNIT} 60H${spec.cols * UNIT}${spec.water ? 'M2 56q3.5 -2.5 7 0t7 0t7 0' : ''}`} strokeWidth={1.2} opacity={0.6} />
      {spec.fixtures.map((f) => (f.id === 'window' ? <circle key={f.id} cx={(f.x + 1) * UNIT} cy={(f.y + 1) * UNIT} r={8} strokeWidth={1} opacity={0.4} /> : <path key={f.id} d={`M${f.x * UNIT + 1} ${(f.id === 'rack' ? f.y : f.y + f.h) * UNIT}h${f.w * UNIT - 2}`} strokeWidth={1} opacity={0.4} />))}
      {boxes.map((b) => <rect key={b.id} x={b.x * UNIT + 1} y={b.y * UNIT + 1} width={b.w * UNIT - 2} height={b.h * UNIT - 2} rx={2.5} strokeWidth={1.7} strokeDasharray={DASH[b.zone]} className="text-tone" stroke="currentColor" fill="currentColor" fillOpacity={0.14} />)}
    </svg>
  );
}
