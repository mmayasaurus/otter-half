// Everything about one plan, and the conversation about it (spec 3.4).
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { CalendarPlus2, Copy, Pencil, Share2, Sparkles, Trash2, Undo2 } from 'lucide-react';
import { Badge, Button, Card, EmptyState, IconButton, Menu, Screen, Section, Skeleton, confirmDialog, toast, type MenuItem } from '@/core/ui';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { ReactionRow, RefChip, ThreadButton, canHandoff, handoff } from '@/kits/us-common-kit';
import { describeRepeat } from '@/kits/us-plan-kit';
import { isWrapped, occRef, routes, type LocalDay, type Occ } from '../model';
import { COPY, OUTCOME, SURPRISE, fill, remindLabel } from '../content/copy';
import { outcomeView } from '../logic/outcome';
import { apartLine, dayText, daysText, whenText } from '../logic/time';
import { nameOf } from '../logic/face';
import { cancelOcc, endSeriesBefore, moveToSomeday, removeEvent, restoreEvent, restoreOcc, unsayYes } from '../data/store';
import { markUnwrapped, removeSurprise } from '../data/surprise';
import { useCalendar, useNowTick, useOcc } from '../data/hooks';
import { MemoryButton, OutcomeCard, TripCard } from '../ui/KindCards';
import { useLeave } from '../ui/leave';
import { OwnerMark } from '../ui/Marks';
import { keepFree } from '../ui/OccRow';
import { ScopeSheet } from '../ui/ScopeSheet';
import { PlaceholderFace, PlannerCard, Unwrap } from '../ui/SurpriseCard';

export function Gone({ onRestore }: { onRestore?: () => void }): ReactElement {
  const nav = useNav();
  return (
    <Screen title="Calendar" back={() => nav.go(routes.home, { replace: true })}>
      <EmptyState
        icon="🫧" title={COPY.goneTitle} body={COPY.goneBody}
        action={(
          <div className="flex flex-col gap-2">
            {onRestore && <Button icon={<Undo2 />} onClick={onRestore}>Put it back</Button>}
            <Button variant={onRestore ? 'ghost' : 'primary'} onClick={() => nav.go(routes.home, { replace: true })}>Back to the calendar</Button>
          </div>
        )}
      />
    </Screen>
  );
}

export function EventDetail({ eventId, occDay, first }: { eventId: string; occDay: LocalDay | null; first: boolean }): ReactElement {
  const found = useOcc(eventId, occDay, first);
  const nav = useNav();
  const c = useCalendar();
  const to = found.status === 'redirect' ? found.path : null;
  useEffect(() => {
    if (to) nav.go(to, { replace: true });
  }, [to, nav]);
  if (found.status === 'loading' || found.status === 'redirect') return <Screen title="Calendar"><Skeleton className="h-40 rounded-card" /></Screen>;
  if (found.status === 'missing') return <Gone />;
  if (found.status === 'removed') {
    // The other one's surprise is not mine to bring back.
    const ev = c.events.find((e) => e.id === eventId)?.data;
    const surprise = ev?.surprise && ev.surprise.revealedAt == null;
    return <Gone onRestore={surprise ? undefined : () => {
      if (found.occDay) restoreOcc(eventId, found.occDay);
      else restoreEvent(eventId);
      sfx.play('pop');
    }} />;
  }
  return <Detail key={found.occ.key} occ={found.occ} />;
}

function Detail({ occ }: { occ: Occ }): ReactElement {
  const c = useCalendar();
  const nav = useNav();
  const leave = useLeave();
  const at = useNowTick();
  const f = c.face(occ);
  const wrapped = isWrapped(occ);
  const target = occRef(occ);
  const [asking, setAsking] = useState<'edit' | 'delete' | null>(null);
  const outcome = outcomeView(occ, c.me.id, at, c.tz);

  // The first look after a reveal is an unwrapping, once.
  const [unwrapping, setUnwrapping] = useState(() => shouldUnwrap(occ, c.me.id));
  useEffect(() => {
    if (shouldUnwrap(occ, c.me.id)) setUnwrapping(true);
  }, [occ, c.me.id]);
  const unwrapped = useCallback(() => {
    markUnwrapped(occ.eventId);
    setUnwrapping(false);
  }, [occ.eventId]);

  const left = useRef(false);
  const leaveWith = (line: string, act: () => (() => void) | null): void => {
    if (left.current) return;
    left.current = true;
    const undo = act();
    sfx.play('whoosh', { volume: 0.4 });
    leave.back(routes.day(occ.day));
    toast(line, { icon: '🫧', duration: 6000, key: 'us-calendar.gone', ...(undo ? { action: { label: 'Undo', onClick: undo } } : {}) });
  };
  const edit = (): void => {
    if (occ.occDay) setAsking('edit');
    else nav.go(routes.edit(occ.eventId));
  };
  const remove = (): void => {
    if (occ.occDay) return setAsking('delete');
    if (!wrapped) return leaveWith(`${occ.title} came off the calendar`, () => removeEvent(occ.eventId, c));
    void confirmDialog({ title: 'Call off the surprise?', body: 'Your secret plan goes with it, for good.', confirmLabel: 'Call it off', cancelLabel: 'Keep it', danger: true })
      .then((yes) => {
        if (!yes) return;
        leaveWith('The surprise is off', () => {
          removeSurprise(occ, c);
          return null;
        });
      });
  };
  const items: MenuItem[] = f.sealed ? [] : [
    ...(wrapped ? [] : [{ label: 'Duplicate', icon: <Copy />, onSelect: () => nav.go(routes.create({ dup: occ.key })) }]),
    ...(!wrapped && canHandoff('us-chat') ? [{ label: 'Share in Chat', icon: <Share2 />, onSelect: () => handoff({ to: 'us-chat', action: 'compose', draft: { share: target } }) }] : []),
    ...(!wrapped && occ.occDay === null ? [{ label: 'Move to Someday', icon: <Sparkles />, onSelect: () => leaveWith('Back in the Someday tray', () => moveToSomeday(occ, c)) }] : []),
    ...(outcome.happened ? [{ label: OUTCOME.undo, icon: <Undo2 />, onSelect: () => unsayYes(occ) }] : []),
    { label: 'Delete', icon: <Trash2 />, danger: true, onSelect: remove },
  ];
  const series = occ as Occ & { occDay: LocalDay };
  const day = dayText(occ.day, c.today);
  // My own surprise says when it really is; what my partner keeps free comes under it.
  const plan = f.secret ? c.plans.get(occ.eventId) : undefined;
  const real = plan ? { allDay: plan.allDay, day: plan.day, endDay: plan.endDay ?? plan.day, start: plan.start ?? undefined, end: plan.end ?? undefined, tz: plan.tz ?? undefined } : occ;
  const apart = apartLine(real, c.apart);

  return (
    <Screen
      title={f.sealed ? SURPRISE.title : 'Plan'} back={() => leave.back(routes.day(occ.day))}
      actions={items.length > 0 && <Menu label="More" items={items} />}
      footer={f.sealed ? undefined : <Button block icon={<Pencil />} onClick={edit}>Edit</Button>}
    >
      {unwrapping ? <Unwrap title={f.title} emoji={f.emoji} onDone={unwrapped} /> : (
        <div className="space-y-4">
          {f.sealed || (wrapped && !f.secret) ? <Card className="py-6"><PlaceholderFace occ={occ} /></Card> : (
            <header className="text-center">
              {f.emoji && <p aria-hidden="true" className="text-5xl leading-tight">{f.emoji}</p>}
              <h2 className="font-display text-3xl leading-tight break-words">{f.title}</h2>
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-ink-2"><OwnerMark who={occ.who} size={11} />{ownerLine(occ, c)}</p>
            </header>
          )}
          {!f.sealed && (
            <Card>
              <p className="nums text-lg font-bold">{whenText(real, c.today)}</p>
              {apart && <p className="text-sm text-ink-2">{apart}</p>}
              {plan && <p className="text-sm text-ink-2">{fill(SURPRISE.kept, { name: c.partner?.name ?? 'Your partner', when: daysText(occ, c.today), free: keepFree(occ) })}</p>}
              {occ.repeat && <p className="text-sm text-ink-2">{describeRepeat(occ.repeat)}</p>}
              {occ.changed && <Badge className="mt-2">Changed for this day</Badge>}
              {f.place && (
                <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
                  <p className="min-w-0 break-words select-text"><span aria-hidden="true">📍 </span>{f.place}</p>
                  <CopyButton text={f.place} />
                </div>
              )}
              {occ.remind.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5 text-sm text-ink-2">
                  <span aria-hidden="true">⏰</span>
                  {occ.remind.map((m) => <Badge key={m}>{remindLabel(m, occ.allDay)}</Badge>)}
                  <span>{remindFor(occ, c)}</span>
                </div>
              )}
            </Card>
          )}
          {f.secret && <PlannerCard occ={occ} />}
          {!wrapped && occ.kind === 'trip' && <TripCard occ={occ} />}
          {!wrapped && occ.kind === 'date' && (
            <>
              <OutcomeCard occ={occ} />
              {outcome.happened && (
                <Card className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold"><span aria-hidden="true">🌟 </span>It happened</p>
                  {!occ.state.memorySentAt && <MemoryButton occ={occ} />}
                </Card>
              )}
              {outcome.declined && (
                <Card className="flex flex-wrap items-center justify-between gap-2">
                  <Badge>{OUTCOME.declined}</Badge>
                  {occ.occDay === null && <Button size="sm" variant="secondary" icon={<CalendarPlus2 />} onClick={() => nav.go(routes.edit(occ.eventId))}>{OUTCOME.newDay}</Button>}
                </Card>
              )}
            </>
          )}
          <Notes text={f.secret ? (c.plans.get(occ.eventId)?.notes ?? undefined) : occ.notes} />
          {occ.from && !f.sealed && (
            <p className="flex flex-wrap items-center gap-2 text-sm text-ink-2">Started as <RefChip target={occ.from} size="sm" /></p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ReactionRow target={target} />
            <ThreadButton target={target} />
          </div>
        </div>
      )}
      <ScopeSheet
        open={asking !== null} onClose={() => setAsking(null)} title={asking === 'delete' ? 'Take off which?' : 'Change which?'}
        choices={asking === 'delete' ? [
          { label: `Just this one · ${day}`, onPick: () => leaveWith(`${occ.title} on ${day} came off`, () => cancelOcc(series)) },
          { label: 'This and all later ones', onPick: () => leaveWith(`${occ.title} stops before ${day}`, () => endSeriesBefore(series, c)) },
          { label: 'Every one', danger: true, onPick: () => leaveWith(`${occ.title} came off the calendar`, () => removeEvent(occ.eventId, c)) },
        ] : [
          { label: `Just this one · ${day}`, onPick: () => nav.go(routes.edit(occ.eventId, occ.occDay, 'one')) },
          { label: everyLabel(c.events.find((e) => e.id === occ.eventId)?.data.day, c.today), onPick: () => nav.go(routes.edit(occ.eventId, occ.occDay, 'all')) },
        ]}
      />
    </Screen>
  );
}

const everyLabel = (first: LocalDay | undefined, today: LocalDay): string => (first && first < today ? 'Every one from now on' : 'Every one');
const shouldUnwrap = (o: Occ, me: string): boolean => !!o.surprise && o.surprise.revealedAt != null && o.surprise.seenAt == null && o.surprise.by !== me;

type People = Pick<ReturnType<typeof useCalendar>, 'me' | 'partner'>;
const ownerLine = (o: Occ, { me, partner }: People): string => (o.who === 'both' ? 'Ours' : o.who === me.id ? 'Mine' : `${nameOf(o.who, me, partner)}'s`);
function remindFor(o: Occ, { me, partner }: People): string {
  if (!partner) return '';
  return o.remindWho === 'both' ? 'for both of you' : o.remindWho === me.id ? 'for you' : `for ${nameOf(o.remindWho, me, partner)}`;
}

function CopyButton({ text }: { text: string }): ReactElement {
  return (
    <IconButton label="Copy the place" size="sm" variant="plain" icon={<Copy />} onClick={() => {
      navigator.clipboard.writeText(text).then(
        () => toast('Copied', { key: 'us-calendar.copied' }),
        () => toast('Press and hold the text to copy it', { key: 'us-calendar.copied' }),
      );
    }} />
  );
}

function Notes({ text }: { text?: string }): ReactElement | null {
  if (!text) return null;
  return <Section title="Notes"><p className="break-words whitespace-pre-wrap select-text">{text}</p></Section>;
}
