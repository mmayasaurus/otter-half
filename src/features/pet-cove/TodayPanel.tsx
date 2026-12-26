// Everything under the scene (spec 3.1): one card at most, things left for me, three quick actions, today's care,
// and what we share. No block ever says who has not done something.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { go, useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { Badge, Button, Card, ListRow, Row, Section, Sheet, Stack, toast } from '@/core/ui';
import { TidePoolMeter, TodayList, completeCareItem, useLowTide, usePearlHalf, useRaftUp, useRipples, useTides, useToday } from '@/kits/pet-cove-kit';
import type { CareItem } from '@/kits/pet-cove-kit';
import { canLeaveWelcome } from './first/firstRun';
import { launchPath, links } from './links';
import { MorningCard } from './MorningCard';
import type { MorningKind } from './night';
import { Tray } from './PocketTray';
import type { Waiting } from './PocketTray';
import { QuickActions } from './QuickActions';
import { useCove } from './state';
import { S } from './strings';

function Prompt({ icon, title, body, cta, onGo, onDismiss }: {
  icon: string; title: string; body: string; cta: string; onGo(): void; onDismiss?(): void;
}): ReactNode {
  return (
    <Card tone="cove">
      <div className="flex items-start gap-3">
        <span className="text-3xl leading-none" aria-hidden="true">{icon}</span>
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-lg leading-snug">{title}</h2>
          <p className="m-0 mt-1 text-sm text-ink-2">{body}</p>
        </div>
      </div>
      <Row gap={2} className="mt-3 flex-wrap justify-end">
        {onDismiss && <Button variant="ghost" onClick={onDismiss}>{S.dismiss}</Button>}
        <Button onClick={onGo}>{cta}</Button>
      </Row>
    </Card>
  );
}

/** At most one card, by priority. */
function CardSlot({ morning, onMorningSeen, onMorningDone }: Pick<TodayPanelProps, 'morning' | 'onMorningSeen' | 'onMorningDone'>): ReactNode {
  const nav = useNav();
  const { me, partner, cove, my, firstRun, trip, myName, patchMe } = useCove();
  if (trip === 'first-back') {
    return <Prompt icon="🎁" title={S.cardBack} body={S.cardBackBody(myName)} cta={S.cardBackCta} onGo={() => nav.go('/back')} />;
  }
  if (morning) return <MorningCard kind={morning} onSeen={onMorningSeen} onDismiss={onMorningDone} />;
  // Only until they arrive: afterwards the parcel is either found or a surprise of its own.
  if (firstRun.state !== 'skipped' && canLeaveWelcome(cove, me.id) && !cove?.welcome && !my?.dismissed?.giftPrompt) {
    return <Prompt icon="🌿" title={S.cardGift} body={partner ? S.cardGiftBodyTwo : S.cardGiftBody} cta={S.cardGiftCta} onGo={() => nav.go('/first/gift')}
      onDismiss={() => patchMe({ dismissed: { ...my?.dismissed, giftPrompt: true } })} />;
  }
  if (firstRun.state === 'skipped' && !my?.dismissed?.meetPrompt) {
    return <Prompt icon="👋" title={S.cardMeet(myName)} body={S.cardMeetBody} cta={S.cardMeetCta} onGo={() => nav.go('/first')}
      onDismiss={() => patchMe({ dismissed: { ...my?.dismissed, meetPrompt: true } })} />;
  }
  return null;
}

function TodayBlock(): ReactNode {
  const nav = useNav();
  const { has, showCare } = useCove();
  const rows = useToday();
  const rest = useLowTide();
  const forage = links.forage(has);
  const add = links.forageAdd(has);
  const openItem = (item: CareItem): void => {
    if (item.launch) return go(launchPath(item.launch, item.id));
    const to = links.item(has, item.module, item.id) ?? forage;
    if (to) return nav.open(to.feature, to.sub);
    completeCareItem(item.id).then(showCare, (error: unknown) => {
      console.warn('[pet-cove] a small thing was not saved', error);
      toast(S.kitError);
    });
  };
  const all = forage && rows.length > 0
    ? <Button size="sm" variant="ghost" onClick={() => nav.open(forage.feature, forage.sub)}>{S.allToday}</Button> : undefined;
  return (
    <Section title={S.today} action={all}>
      {rows.length === 0 && !rest.on
        ? (
          <Card variant="flat" className="flex flex-wrap items-center justify-between gap-2 bg-surface-2">
            <p className="m-0 text-ink-2">{S.todayEmpty}</p>
            {add && <Button size="sm" variant="ghost" className="-mx-3.5" onClick={() => nav.open(add.feature, add.sub)}>{S.todayAdd}</Button>}
          </Card>
        )
        : <TodayList compact max={5} showLanes onOpen={openItem} onResult={showCare} />}
    </Section>
  );
}

/** Three small daily invitations, exactly as the kit deals them (none until it ships them). */
function RipplesBlock(): ReactNode {
  const ripples = useRipples();
  if (ripples.length === 0) return null;
  return (
    <Section title={S.ripples}>
      <Card padded={false}>
        {ripples.map((r) => (
          <ListRow key={r.id} title={r.title} leading={r.done ? '✅' : '🫧'} trailing={<Badge tone="cove">{S.rippleLane[r.lane]}</Badge>}
            onClick={r.hint ? () => go(r.hint ?? '') : undefined} />
        ))}
      </Card>
      <p className="m-0 mt-2 text-center text-sm text-ink-2">{S.ripplesFoot}</p>
    </Section>
  );
}

function TogetherBlock(): ReactNode {
  const { waiting } = usePearlHalf();
  const { together } = useTides();
  const { online } = useConnection();
  const [explain, setExplain] = useState(false);
  return (
    <Section title={S.together}>
      <Stack gap={3}>
        {waiting && (
          <Card tone="pearl" className="flex items-center gap-3" padded="sm">
            <span className="text-2xl" aria-hidden="true">🫧</span>
            <p className="m-0 min-w-0 flex-1 text-sm text-ink">{waiting === 'mine' ? S.plankMine : S.plankTheirs}</p>
          </Card>
        )}
        <TidePoolMeter onPress={() => setExplain(true)} />
        <p className="m-0 text-center text-sm font-bold text-ink-2">{S.tidesTogether(together)}</p>
        {!online && <p role="status" className="m-0 text-center text-sm text-ink-2">{S.atSea}</p>}
      </Stack>
      <Sheet open={explain} onClose={() => setExplain(false)} title={S.poolExplainTitle} tone="cove" footer={<Button block onClick={() => setExplain(false)}>{S.lovely}</Button>}>
        <p className="m-0 text-ink">{S.poolExplain}</p>
      </Sheet>
    </Section>
  );
}

export interface TodayPanelProps {
  waiting: Waiting[];
  morning: MorningKind | null;
  onMorningSeen(kind: MorningKind): void;
  onMorningDone(): void;
  /** my otter has turned in for tonight */
  tucked: boolean;
}

export function TodayPanel({ waiting, morning, onMorningSeen, onMorningDone, tucked }: TodayPanelProps): ReactNode {
  const raft = useRaftUp();
  const [stillUp, setStillUp] = useState(false);
  return (
    <div className="relative z-10 -mt-5 flex min-h-[40dvh] flex-col gap-6 [&>.oh-section]:mt-2 rounded-t-[1.75rem] bg-bg px-4 pt-6 pb-10">
      <CardSlot morning={morning} onMorningSeen={onMorningSeen} onMorningDone={onMorningDone} />
      {tucked && (
        <div className="flex flex-col items-center gap-2 py-4 text-center" data-tucked="true">
          <p role="status" className="m-0 font-display text-xl text-balance text-ink">{raft.state === 'rafted' ? S.rafted : S.kelpWrapped}</p>
          <p className="m-0 text-ink-2">{S.tuckedIn}</p>
          {!stillUp && <Button variant="ghost" onClick={() => setStillUp(true)}>{S.stillUp}</Button>}
        </div>
      )}
      {(!tucked || stillUp) && (
        <>
          <Tray waiting={waiting} />
          <QuickActions />
          <TodayBlock />
          <RipplesBlock />
          <TogetherBlock />
        </>
      )}
    </div>
  );
}
