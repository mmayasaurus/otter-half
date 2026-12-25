// The story of one holdfast, in "we" terms, and its controls (spec 3.4).
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { DoorOpen, Pencil, Wind } from 'lucide-react';
import { useNav } from '@/core/nav';
import { day } from '@/core/services';
import { Button, Card, Chip, EmptyState, Screen, Section, Skeleton, confirmDialog, formatDate, toast } from '@/core/ui';
import { archiveCareItem, leaveCareItem, rhythm, saveCareItem, useRhythm, useVisibleRestDays } from '@/kits/pet-cove-kit';
import type { CareEntry } from '@/kits/pet-cove-kit';
import { COPY, POOLS, RHYTHM } from '../content/copy';
import { template } from '../content/templates';
import { scheduleWords } from '../logic/canopy';
import { HISTORY_DAYS, ID, TINY_MAX } from '../logic/constants';
import { clearNote, joinedKey, plantedKey } from '../logic/effects';
import { historyBeads } from '../logic/growth';
import { fill } from '../logic/text';
import { useGarden } from '../logic/useGarden';
import type { Growing } from '../logic/useGarden';
import { frondWords, lanternWords, spanWords, stageLine } from '../logic/words';
import { StalkPortrait } from '../scene/GardenScene';
import { BeadString } from '../ui/BeadString';
import { TendWide } from '../ui/BedRow';
import { ModeTag } from '../ui/Glyphs';
import { JoinSheet } from '../ui/JoinSheet';
import { PerDay, TinyField } from '../ui/TinyFields';
import { useJuice } from '../ui/useJuice';
import { explain, useTending } from '../ui/useTending';

export function StalkDetail({ itemId }: { itemId: string }): ReactNode {
  const nav = useNav();
  const garden = useGarden();
  const g = garden.find(itemId);
  if (g) return <Story g={g} />;
  return (
    <Screen title={COPY.title} tone="cove">
      {garden.loading || !garden.ready
        ? <Skeleton variant="card" height={200} />
        : <EmptyState icon="🪨" title={COPY.unknownTitle} body={COPY.unknownBody} action={<Button onClick={() => nav.go('/', { replace: true })}>{COPY.toGarden}</Button>} />}
    </Screen>
  );
}

const label = (score: number): string => RHYTHM[score < 0.2 ? 0 : score < 0.5 ? 1 : score < 0.8 ? 2 : 3];

function Story({ g }: { g: Growing }): ReactNode {
  const nav = useNav();
  const garden = useGarden();
  const { me, partner, members, entries, today, at } = garden;
  const { item, live, view, bed, archived } = g;
  const shared = (item.acceptedBy ?? []).some((m) => m !== me.id);
  const [joining, setJoining] = useState(false);
  const tending = useTending(garden);
  const { note, say } = tending;
  const juice = useJuice(garden, say, { since: false });
  const restDays = useVisibleRestDays(me.id);

  const ours = useMemo(() => entries.filter((e) => e.refId === item.id), [entries, item.id]);
  // The garden already holds this month and the last one, which is always more than the 28 days of the string.
  const beads = useMemo(() => {
    const days = Array.from({ length: HISTORY_DAYS }, (_, i) => day.add(today, i - HISTORY_DAYS + 1));
    return historyBeads(ours, live.mode, members, at, days, restDays);
  }, [ours, live.mode, members, at, today, restDays]);
  // One rhythm for the two of us. The kit's hook covers only my own half of a Twin, so that one is worked out here:
  // a done day is a day either of us tended it.
  const kitRhythm = useRhythm(item.id, HISTORY_DAYS);
  const twinScore = useMemo(() => rhythm(ours as CareEntry[], item, today, undefined, { viewer: me.id }), [ours, item, today, me.id]);

  // Being here answers the notes that led here.
  useEffect(() => {
    if (partner) clearNote(live.plantedBy === me.id ? joinedKey(item.id, partner.id) : plantedKey(item.id));
  }, [item.id, live.plantedBy, me.id, partner]);

  const act = async (work: () => Promise<void>, said: string): Promise<void> => {
    try {
      await work();
      toast(said);
      nav.go('/', { replace: true });
    } catch (error) {
      toast(explain(error), { key: `${ID}:problem` });
    }
  };
  const seed = async (): Promise<void> => {
    if (await confirmDialog({ title: fill(COPY.toSeedTitle, { title: item.title }), body: COPY.toSeedBody, confirmLabel: COPY.toSeed, icon: '🍂' })) {
      await act(() => archiveCareItem(item.id), COPY.toSeedDone);
    }
  };

  return (
    <Screen title={item.title} tone="cove">
      <StalkPortrait growing={g} fresh={juice.fresh[item.id]} />
      <p className="mt-3 text-center font-bold text-ink" role="status">{archived ? COPY.seeded : (note ?? stageLine(g, today))}</p>
      {view.pearlWaiting && !archived && <p className="mt-1 text-center text-sm text-pearl">{POOLS.pearlWaiting[0]}</p>}

      <div className="mt-4 flex items-start gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-control bg-tone-soft text-2xl" aria-hidden="true">{item.icon}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl break-words text-ink">{item.title}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-2"><Chip size="sm"><ModeTag mode={live.mode} /></Chip>{scheduleWords(item.schedule)}</div>
        </div>
      </div>

      {!archived && <div className="mt-4"><TendWide g={g} garden={garden} tending={tending} onJoin={() => setJoining(true)} /></div>}

      {!archived && (
        <Section title={COPY.rhythm}>
          <Card>
            <p className="mb-1 font-bold text-ink first-letter:uppercase" data-testid="rhythm">{live.mode === 'parallel' ? label(twinScore) : kitRhythm.label}</p>
            <BeadString beads={beads} />
          </Card>
        </Section>
      )}

      <Section title={COPY.totals}>
        <Card>
          <ul className="flex flex-col gap-1.5 text-ink" data-testid="totals">
            <li>{spanWords(view, live.plantedDay)}</li>
            {live.mode !== 'either' && view.lanterns > 0 && <li>{lanternWords(view.lanterns)}</li>}
            {live.canopyAt !== undefined && <li>{fill(COPY.inCanopy, { date: formatDate(live.canopyAt) })}</li>}
            {view.fronds > 0 && <li>{frondWords(view.fronds)}</li>}
          </ul>
        </Card>
      </Section>

      {live.mode === 'parallel' && bed.joined && !archived && <MySize g={g} />}

      {bed.joined && !archived && (
        <Section title={COPY.more}>
          <div className="flex flex-col gap-2 pb-6">
            <Button block variant="secondary" icon={Pencil} onClick={() => nav.go(`/stalk/${encodeURIComponent(item.id)}/edit`)}>{COPY.edit}</Button>
            {/* Never both: nobody can put away something the other one is still growing. */}
            {shared
              ? <Button block variant="ghost" icon={DoorOpen} onClick={() => void act(() => leaveCareItem(item.id), COPY.steppedBack)}>{COPY.stepBack}</Button>
              : <Button block variant="ghost" icon={Wind} onClick={() => void seed()}>{COPY.toSeed}</Button>}
          </div>
        </Section>
      )}
      <JoinSheet g={joining ? g : undefined} tending={tending} onClose={() => setJoining(false)} />
      {tending.toastNode}
    </Screen>
  );
}

/** My tiny version and my times a day, changed in place. My partner's are never shown. */
function MySize({ g }: { g: Growing }): ReactNode {
  const { me } = useGarden();
  const mine = g.item.per?.[me.id];
  const [tiny, setTiny] = useState(mine?.tiny ?? '');
  const [perDay, setPerDay] = useState(mine?.perDay ?? 1);
  useEffect(() => { setTiny(mine?.tiny ?? ''); setPerDay(mine?.perDay ?? 1); }, [mine?.tiny, mine?.perDay]);
  const changed = tiny.trim() !== (mine?.tiny ?? '') || perDay !== (mine?.perDay ?? 1);
  const save = useCallback(async (): Promise<void> => {
    try {
      await saveCareItem({ ...g.item, per: { ...g.item.per, [me.id]: { ...mine, tiny: [...tiny.trim()].slice(0, TINY_MAX).join('') || undefined, perDay } } });
      toast(COPY.saved);
    } catch (error) {
      toast(explain(error), { key: `${ID}:problem` });
    }
  }, [g.item, me.id, mine, tiny, perDay]);
  return (
    <Section title={COPY.mySize} description={COPY.mySizeHint}>
      <Card>
        <div className="flex flex-col gap-4">
          <TinyField label={COPY.myTiny} value={tiny} onChange={setTiny} ideas={template(g.live.templateId)} />
          <PerDay value={perDay} onChange={setPerDay} />
          {changed && <Button block variant="secondary" onClick={() => void save()}>{COPY.save}</Button>}
        </div>
      </Card>
    </Section>
  );
}
