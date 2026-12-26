// One idea: read it, talk about it, plan it, stamp it (spec 3.5).
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { CalendarPlus, EllipsisVertical, Stamp as StampIcon } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, Card, confirmDialog, EmptyState, Menu, Screen, Section, SegmentedControl, Stack, Switch, toast } from '@/core/ui';
import { SyncWave, ThreadButton } from '@/kits/us-common-kit';
import type { Vote } from '@/kits/us-seal-kit';
import { OfflineLine, useLast } from '../components/bits';
import { DateCardFace, EmojiTile } from '../components/DateCardFace';
import { ScheduleSheet } from '../components/ScheduleSheet';
import { Stamp } from '../components/Stamp';
import { StampSheet, type StampTarget } from '../components/StampSheet';
import { CATEGORY, DID_IT, LET_GO, longDay, pickLine } from '../copy';
import { useDates } from '../context';
import { hasSource, ideaState, openPlan, planIdFor } from '../logic/pile';
import { ideaRef } from '../refs';
import { again, bringBack, calendarReady, COLL, keepPlanOffFeed, removeCustom, toCalendar, tuck, unpencil } from '../store';

const ANSWERS: { value: Vote; label: string }[] = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'Not for us' }, { value: 'later', label: 'Later' }];

export function IdeaScreen({ cardId }: { cardId: string }): ReactElement {
  const { ctx, today, cardOf, bm, book, cast, flush, partnerName, pending } = useDates();
  const nav = useNav();
  const [when, setWhen] = useState<'new' | 'move' | null>(null);
  const whenLast = useLast(when);
  const [stamping, setStamping] = useState<StampTarget | null>(null);
  useEffect(() => flush, [flush]);

  const card = cardOf(cardId);
  const state = ideaState(cardId, ctx, today);
  const plan = openPlan(cardId, ctx);
  const rounds = book.stamps.filter((s) => s.cardId === cardId).sort((a, b) => b.round - a.round);
  // A card that is gone lives on in what its plan or stamp remembers of it.
  const snap = card ?? [...ctx.done.values(), ...ctx.plans.values()].find((x) => x.cardId === cardId);
  const back = (): void => nav.back();

  if (!snap) {
    return (
      <Screen title="Idea" back={back}>
        <EmptyState icon="🌊" title="This idea has drifted off." action={<Button onClick={() => nav.go('/pile', { replace: true })}>Open the Yes pile</Button>} />
      </Screen>
    );
  }
  const idea = { id: cardId, title: snap.title, emoji: snap.emoji, cat: snap.cat };
  const stampIt = (): void => setStamping({ planId: planIdFor(cardId, ctx.done), idea });
  const remove = async (): Promise<void> => {
    if (!(await confirmDialog({ title: `Remove '${idea.title}'?`, body: 'It leaves the pile for both of you. Stamps you already made stay.', confirmLabel: 'Remove', danger: true }))) return;
    removeCustom(cardId);
    nav.go('/pile', { replace: true });
  };
  const inPlay = card && (state === 'in-pile' || state === 'pencilled' || state === 'did-it-happen');
  const syncing = pending.has(`${COLL.custom}/${cardId}`) || pending.has(`${COLL.pile}/${cardId}`) || (plan !== null && pending.has(`${COLL.plans}/${plan.id}`));

  return (
    <Screen
      title="Idea" back={back}
      actions={<>
        <SyncWave pending={syncing} />
        <ThreadButton target={ideaRef(cardId, idea)} compact />
        {inPlay && <Menu label="Idea options" icon={EllipsisVertical} items={[
          { label: 'Tuck away', onSelect: () => { tuck(cardId); toast('Tucked away.', { action: { label: 'Bring back', onClick: () => bringBack(cardId) } }); } },
          card.custom === true && { label: 'Edit', onSelect: () => nav.go(`/idea/${cardId}/edit`) },
          card.custom === true && { label: 'Remove', danger: true, onSelect: () => void remove() },
        ]} />}
      </>}
    >
      <OfflineLine />
      {card ? (
        <div className="mx-auto w-full max-w-[380px] overflow-hidden rounded-card border border-line shadow-card"><DateCardFace card={card} /></div>
      ) : (
        <Card><div className="flex items-center gap-3"><EmojiTile card={idea} size="lg" /><div><h2 className="font-display text-xl font-semibold">{idea.title}</h2><p className="text-sm text-ink-2">{CATEGORY[idea.cat].label}</p></div></div></Card>
      )}

      <div className="mt-5" data-state={state}>
        {state === 'tucked' && (
          <Block title="Tucked away" body="Out of the pile for now, and out of the jar.">
            <Button block onClick={() => bringBack(cardId)}>Bring back</Button>
          </Block>
        )}
        {state === 'in-pile' && card && (
          <Stack gap={2}>
            <Button block icon={CalendarPlus} onClick={() => setWhen('new')}>Schedule it</Button>
            <Button block variant="secondary" icon={StampIcon} onClick={stampIt}>We did this</Button>
          </Stack>
        )}
        {state === 'pencilled' && plan && (
          <Block title={`Pencilled in for ${longDay(plan.day, today)}`}>
            <Button block icon={StampIcon} onClick={stampIt}>We did this</Button>
            {card && !plan.onCalendar && calendarReady() && <Button block variant="secondary" icon={CalendarPlus} onClick={() => toCalendar(plan.id, card, plan.day)}>Put it on the Calendar</Button>}
            <div className="flex flex-wrap gap-2">
              {card && <Button className="flex-1" variant="ghost" onClick={() => setWhen('move')}>Change day</Button>}
              <Button className="flex-1" variant="ghost" onClick={() => { unpencil(plan.id); toast('Unpencilled. It stays in the pile.'); }}>Unpencil</Button>
            </div>
            <Switch label="Keep this one off the feed" value={plan.offFeed === true} onChange={(on) => keepPlanOffFeed(plan.id, on)} />
          </Block>
        )}
        {state === 'did-it-happen' && plan && (
          <Block title={pickLine(DID_IT, `happened:${plan.id}`, { title: idea.title })} body={`It was pencilled in for ${longDay(plan.day, today)}.`}>
            <Button block icon={StampIcon} onClick={stampIt}>Yes, stamp it</Button>
            <div className="flex flex-wrap gap-2">
              {card && <Button className="flex-1" variant="secondary" onClick={() => setWhen('move')}>Move it</Button>}
              <Button className="flex-1" variant="ghost" onClick={() => { unpencil(plan.id); toast(pickLine(LET_GO, plan.id)); }}>Let it go</Button>
            </div>
          </Block>
        )}
        {state === 'done' && rounds[0] && (
          <Block title={`Stamped ${longDay(rounds[0].day, today)}`}>
            <div className="flex items-center gap-4">
              <Stamp stamp={rounds[0]} today={today} size={104} />
              <div className="flex flex-1 flex-col gap-2">
                <Button block onClick={() => nav.go(`/done/${rounds[0].id}`)}>Open in Passport</Button>
                {card && <Button block variant="ghost" onClick={() => { again(cardId, hasSource(cardId, ctx)); toast('Back in the Yes pile.', { icon: '🎟️' }); }}>Do it again</Button>}
              </div>
            </div>
          </Block>
        )}
        {state === 'not-in-pile' && card && (
          <Block title="Your answer" body={`Only shown to ${partnerName} if you both say yes`}>
            <SegmentedControl<Vote | ''> label="Your answer" options={ANSWERS} value={bm.myVotes[cardId] ?? ''} onChange={(v) => { if (v) cast(cardId, v); }} />
          </Block>
        )}
      </div>

      {rounds.length > (state === 'done' ? 1 : 0) && (
        <Section title="Done before">
          <div className="flex flex-wrap gap-4">
            {rounds.slice(state === 'done' ? 1 : 0).map((s) => (
              <button key={s.id} type="button" onClick={() => nav.go(`/done/${s.id}`)} className="rounded-pill"><Stamp stamp={s} today={today} size={72} /></button>
            ))}
          </div>
        </Section>
      )}

      {card && <ScheduleSheet idea={card} open={when !== null} onClose={() => setWhen(null)} move={whenLast === 'move' && plan ? { planId: plan.id, day: plan.day } : undefined} />}
      <StampSheet target={stamping} onClose={() => setStamping(null)} onDone={(id) => nav.go(`/done/${id}`)} />
    </Screen>
  );
}

function Block({ title, body, children }: { title: string; body?: string; children: ReactNode }): ReactElement {
  return (
    <section className="flex flex-col gap-3">
      <div><h2 className="font-display text-xl leading-tight font-semibold text-balance">{title}</h2>{body && <p className="mt-0.5 text-sm text-ink-2">{body}</p>}</div>
      {children}
    </section>
  );
}
