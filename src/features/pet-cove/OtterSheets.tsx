// The two otter sheets (spec 3.2, 3.3). Mine shows everything; my partner's shows only what they allow: never
// Warmth, counts, history or whether they are around.
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Badge, Button, Card, ListRow, PartnerGate, Row, Sheet, Stack, formatTime } from '@/core/ui';
import { WISH_CHIPS, WarmthMeter, useLowTide, useRaftUp, useSheltering, useSky, useTides, useWarmth, useWhereabouts } from '@/kits/pet-cove-kit';
import type { Whereabouts, WishChip } from '@/kits/pet-cove-kit';
import { Otter, STAGES, StageBadge, TraitBars, daysToNextStage, stageIndex, useDuoTitle } from '@/kits/pet-otter-kit';
import type { Pronouns, SkyIcon } from '@/kits/pet-otter-kit';
import { links } from './links';
import type { LinkTarget } from './links';
import { Ring } from './scene/props';
import { named, useCove } from './state';
import { S } from './strings';
import { WaveButton } from './Wave';

const SKY_ICON: Record<SkyIcon, string> = { sparkling: '✨', still: '🪞', choppy: '🌊', foggy: '🌫️' };
const pronounText = (p: Pronouns): string => (p.nameOnly ? '' : `${p.subject} / ${p.object}`);

/** The same words the Float puts under an otter. */
export function whereLine(w: Whereabouts, at: number): string {
  if (w.state === 'voyage' && w.until > at) return S.capOut(w.label, formatTime(w.until));
  if (w.state === 'resting') return S.capResting;
  if (w.state === 'sheltering') return S.capLee;
  if (w.state === 'asleep') return S.vcAsleep;
  return S.atHome;
}

function Block({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }): ReactNode {
  return (
    <Card variant="flat" className="bg-surface-2">
      <Row gap={2} className="mb-2 items-center justify-between"><h3 className="m-0 text-sm font-bold text-ink-2">{title}</h3>{aside}</Row>
      {children}
    </Card>
  );
}

function Duo(): ReactNode {
  const duo = useDuoTitle();
  if (!duo) return null;
  return <Block title={S.rowDuo}><p className="m-0 font-display text-lg text-ink">{duo.title}</p><p className="m-0 mt-1 text-sm text-ink-2">{duo.blurb}</p></Block>;
}

function LinkRow({ to, icon, title, subtitle }: { to: LinkTarget | null; icon: string; title: string; subtitle?: string }): ReactNode {
  const nav = useNav();
  return to && <ListRow clamp={false} leading={icon} title={title} subtitle={subtitle} chevron onClick={() => nav.open(to.feature, to.sub)} />;
}

export function MeSheet({ open, onClose, onRaftUp }: { open: boolean; onClose(): void; onRaftUp(): void }): ReactNode {
  return <Sheet open={open} onClose={onClose} tone="cove" size="full" label={S.rowTraits}><MeBody onRaftUp={onRaftUp} /></Sheet>;
}

function MeBody({ onRaftUp }: { onRaftUp(): void }): ReactNode {
  const nav = useNav();
  const { me, myOtter, myName, has } = useCove();
  const tides = useTides();
  const warmth = useWarmth();
  const sky = useSky(me.id);
  const rest = useLowTide();
  const raft = useRaftUp();
  if (!myOtter || !named(myOtter)) {
    return (
      <Stack gap={4} className="items-center text-center">
        <Otter memberId={me.id} size={140} animate label="" />
        <p className="m-0 text-ink-2">{S.meetLead}</p>
        <Button size="lg" block onClick={() => nav.go('/first/meet')}>{S.meetYourOtter}</Button>
      </Stack>
    );
  }
  const toNext = daysToNextStage(myOtter.tideDays);
  const next = STAGES[stageIndex(myOtter.stage) + 1];
  const pronouns = pronounText(myOtter.pronouns);
  return (
    <Stack gap={4}>
      <div className="flex flex-col items-center text-center">
        <Otter memberId={me.id} size={140} animate label="" sky={sky} />
        <h2 className="m-0 text-2xl [overflow-wrap:anywhere]">{myName}</h2>
        {pronouns && <p className="m-0 text-sm text-ink-2">{pronouns}</p>}
      </div>
      <Block title={S.rowStage}>
        <StageBadge stage={myOtter.stage} showName />
        <p className="m-0 mt-2 text-ink">{toNext === null || !next ? S.keystone : S.daysTo(toNext, next.name)}</p>
        <p className="m-0 text-sm text-ink-2">{S.yourTideDays(tides.mine)}</p>
      </Block>
      <Block title={S.rowWarmth} aside={warmth.gentleDay ? <Badge tone="cove" variant="soft" label={S.gentleDay}>{S.gentleDay}</Badge> : undefined}>
        <Row gap={3} className="items-center"><WarmthMeter compact /><p className="m-0 min-w-0 flex-1 text-ink">{S.warmthLine(Math.floor(warmth.now))}</p></Row>
      </Block>
      <Block title={S.rowTraits}><TraitBars traits={myOtter.traits} /></Block>
      <Duo />
      {sky && (
        <Block title={S.rowSky}><p className="m-0 text-ink"><span aria-hidden="true">{SKY_ICON[sky]} </span>{S.skyName[sky]} <span className="text-sm text-ink-2">· {S.skyShared}</span></p></Block>
      )}
      <Card padded={false}>
        <LinkRow to={links.lookingPool(has)} icon="🪞" title={S.lookingPool} subtitle={S.lookingPoolSub} />
        <ListRow leading="🛌" title={S.lowTide} subtitle={S.lowTideSub} trailing={rest.on ? S.lowTideOn : undefined} chevron onClick={() => nav.go('/low-tide')} />
        {!raft.mine && <ListRow leading="🐾" title={S.raftUpNow} subtitle={S.raftUpNowSub} chevron onClick={onRaftUp} />}
      </Card>
    </Stack>
  );
}

export function PartnerSheet({ open, onClose }: { open: boolean; onClose(): void }): ReactNode {
  const { partner, partnerName } = useCove();
  return (
    <Sheet open={open} onClose={onClose} tone="cove" size={partner ? 'full' : 'auto'} label={partner ? partnerName : S.spareSheetTitle}>
      {partner ? <PartnerBody partnerId={partner.id} member={partner.name} /> : <Spare />}
    </Sheet>
  );
}

function Spare(): ReactNode {
  return (
    <Stack gap={3} className="items-center text-center">
      <Ring size={120} color="#F2E3C4" />
      <PartnerGate title={S.capSpare} compact>{null}</PartnerGate>
    </Stack>
  );
}

function PartnerBody({ partnerId, member }: { partnerId: string; member: string }): ReactNode {
  const { partnerOtter, partnerName, clock, has } = useCove();
  const where = useWhereabouts(partnerId);
  const sky = useSky(partnerId);
  const rest = useLowTide(partnerId);
  const lee = useSheltering(partnerId);
  const wish: WishChip | undefined = (rest.on && rest.visibleToPartner ? rest.wish : undefined) ?? lee?.wish;
  const quiet = wish === 'space' || wish === 'nothing';
  return (
    <Stack gap={4} data-sheet="partner">
      <div className="flex flex-col items-center text-center">
        <Otter memberId={partnerId} size={140} animate label="" sky={sky} />
        <h2 className="m-0 text-2xl [overflow-wrap:anywhere]">{partnerName}</h2>
        <p className="m-0 text-sm text-ink-2">{S.partnerOtter(member)}</p>
        <div className="mt-2"><StageBadge stage={partnerOtter?.stage ?? 'fluff'} showName /></div>
      </div>
      {wish && <Card tone="cove"><p className="m-0 text-ink">{S.wishLine(WISH_CHIPS.find((w) => w.id === wish)?.label ?? S.wish[wish])}</p></Card>}
      <Block title={S.rowWhere}><p className="m-0 text-ink">{whereLine(where, clock.at)}</p></Block>
      {sky && <Block title={S.rowSky}><p className="m-0 text-ink"><span aria-hidden="true">{SKY_ICON[sky]} </span>{S.skyName[sky]}</p></Block>}
      <Duo />
      {(links.chirp(has) || links.pocket(has)) && (
        <Card padded={false}>
          <LinkRow to={links.chirp(has)} icon="🎶" title={S.sendChirp} />
          <LinkRow to={links.pocket(has)} icon="🎁" title={S.slipPocket} />
        </Card>
      )}
      {!quiet && <div className="text-center"><WaveButton block /><p className="m-0 mt-2 text-sm text-ink-2">{S.waveSub}</p></div>}
    </Stack>
  );
}
